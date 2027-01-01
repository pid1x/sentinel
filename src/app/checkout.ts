import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

export const GIT_TIMEOUT_MS = 10 * 60 * 1000;

type Source = { cloneUrl: string; token: string; base: string; head: string };

/**
 * Fetches both commits without history into a fresh temporary directory, checks out the head
 * and deletes the directory once `use` has ended, also when it failed.
 */
export async function withCheckout<T>(
  { cloneUrl, token, base, head }: Source,
  use: (directory: string) => Promise<T>,
): Promise<T> {
  const directory = await mkdtemp(join(tmpdir(), "sentinel-"));
  const git = (...args: string[]) =>
    run("git", ["-C", directory, ...args], {
      env: gitEnvironment(cloneUrl, token),
      timeout: GIT_TIMEOUT_MS,
    });
  try {
    await git("init", "--quiet");
    await git("fetch", "--quiet", "--no-tags", "--depth=1", cloneUrl, base, head);
    await git("checkout", "--quiet", "--detach", head);
    return await use(directory);
  } finally {
    await rm(directory, { recursive: true, force: true, maxRetries: 3 });
  }
}

/**
 * Git without the machine's own configuration and without Sentinel's private key. The token goes
 * through the environment, so that neither the process list nor the checkout shows it.
 */
function gitEnvironment(cloneUrl: string, token: string): NodeJS.ProcessEnv {
  const inherited = Object.entries(process.env).filter(([name]) => !/^(GIT|SENTINEL)_/.test(name));
  const login = Buffer.from(`x-access-token:${token}`).toString("base64");
  const settings = [
    [`http.${cloneUrl}.extraHeader`, `Authorization: Basic ${login}`],
    // Background maintenance would still write while the directory is being deleted.
    ["maintenance.auto", "false"],
    ["gc.auto", "0"],
  ];
  return {
    ...Object.fromEntries(inherited),
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_TERMINAL_PROMPT: "0",
    GIT_CONFIG_COUNT: String(settings.length),
    ...Object.fromEntries(
      settings.flatMap(([key, value], index) => [
        [`GIT_CONFIG_KEY_${index}`, key],
        [`GIT_CONFIG_VALUE_${index}`, value],
      ]),
    ),
  };
}
