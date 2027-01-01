import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

/** A real git repository on disk that stands in for the one on GitHub. */
export class LocalRepository {
  readonly directory: string;

  constructor(directory: string) {
    this.directory = directory;
    mkdirSync(directory, { recursive: true });
    git(directory, "init", "--quiet", "--initial-branch=main");
  }

  // A file:// URL makes git use its transfer protocol, as it does with GitHub.
  // A plain path would copy the whole history.
  get cloneUrl(): string {
    return pathToFileURL(this.directory).href;
  }

  commit(files: Record<string, string>): string {
    for (const [path, content] of Object.entries(files)) {
      const file = join(this.directory, path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, content);
    }
    git(this.directory, "add", "--all");
    git(this.directory, "commit", "--quiet", "--message=Change");
    return git(this.directory, "rev-parse", "HEAD");
  }
}

export function git(directory: string, ...args: string[]): string {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")),
  );
  return execFileSync("git", args, {
    cwd: directory,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...env,
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_AUTHOR_NAME: "Author",
      GIT_AUTHOR_EMAIL: "author@example.com",
      GIT_COMMITTER_NAME: "Author",
      GIT_COMMITTER_EMAIL: "author@example.com",
    },
  }).trim();
}
