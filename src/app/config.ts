import { createPrivateKey, type KeyObject } from "node:crypto";
import { readFile } from "node:fs/promises";
import { errorMessage } from "../error-message.ts";

export type Config = {
  githubApiUrl: string;
  appId: number;
  pollIntervalSeconds: number;
  /** Accounts whose installations are served, in lower case. */
  accounts: Set<string>;
};

const SETTINGS = ["githubApiUrl", "appId", "pollIntervalSeconds", "accounts"];
// Node turns a wait of more than 24.8 days into 1 ms, so the next poll would start at once.
const LONGEST_POLL_INTERVAL_SECONDS = 24 * 60 * 60;

/** Reads the file named by `SENTINEL_CONFIG`. Throws with the file and the place of an error. */
export async function readConfig(env: NodeJS.ProcessEnv): Promise<Config> {
  const file = env.SENTINEL_CONFIG;
  if (!file) throw new Error("SENTINEL_CONFIG: expected the path of the configuration file");
  try {
    return parseConfig(JSON.parse(await readFile(file, "utf8")));
  } catch (error) {
    throw new Error(`${file}: ${errorMessage(error)}`);
  }
}

function parseConfig(value: unknown): Config {
  if (!isObject(value)) throw new Error("expected an object with the settings");
  refuseUnknown(value, SETTINGS);

  const {
    githubApiUrl = "https://api.github.com",
    appId,
    pollIntervalSeconds = 60,
    accounts,
  } = value;
  if (
    typeof githubApiUrl !== "string" ||
    !/^https?:$/.test(URL.parse(githubApiUrl)?.protocol ?? "")
  ) {
    throw new Error("githubApiUrl: expected a web address");
  }
  if (!isWholeNumber(appId, Number.MAX_SAFE_INTEGER)) {
    throw new Error("appId: expected the number of the GitHub App");
  }
  if (!isWholeNumber(pollIntervalSeconds, LONGEST_POLL_INTERVAL_SECONDS)) {
    throw new Error(
      `pollIntervalSeconds: expected a whole number from 1 to ${LONGEST_POLL_INTERVAL_SECONDS}`,
    );
  }
  if (!isObject(accounts)) {
    throw new Error("accounts: expected an object with one entry per allowed account");
  }
  for (const [account, settings] of Object.entries(accounts)) {
    if (!isObject(settings)) throw new Error(`accounts.${account}: expected an object`);
    refuseUnknown(settings, [], `accounts.${account}.`);
  }

  return {
    githubApiUrl: githubApiUrl.replace(/\/+$/, ""),
    appId,
    pollIntervalSeconds,
    accounts: new Set(Object.keys(accounts).map((account) => account.toLowerCase())),
  };
}

/** Takes the app's private key from the environment or from the key file named there. */
export async function readPrivateKey(env: NodeJS.ProcessEnv): Promise<KeyObject> {
  const file = env.SENTINEL_PRIVATE_KEY_FILE;
  if (!env.SENTINEL_PRIVATE_KEY && !file) {
    throw new Error("Set SENTINEL_PRIVATE_KEY_FILE or SENTINEL_PRIVATE_KEY to the app's key");
  }
  const source = env.SENTINEL_PRIVATE_KEY ? "SENTINEL_PRIVATE_KEY" : "SENTINEL_PRIVATE_KEY_FILE";
  try {
    return createPrivateKey(env.SENTINEL_PRIVATE_KEY || (await readFile(file ?? "", "utf8")));
  } catch (error) {
    throw new Error(`${source}: ${errorMessage(error)}`);
  }
}

function refuseUnknown(value: Record<string, unknown>, known: string[], prefix = ""): void {
  const unknown = Object.keys(value).find((key) => !known.includes(key));
  if (unknown !== undefined) throw new Error(`${prefix}${unknown}: unknown setting`);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isWholeNumber(value: unknown, highest: number): value is number {
  return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= highest;
}
