import { createSign, type KeyObject } from "node:crypto";
import { GIT_TIMEOUT_MS } from "./checkout.ts";
import type { Clock } from "./clock.ts";

export type Installation = { id: number; account: { login: string } };
export type Repository = { full_name: string; clone_url: string };
export type PullRequest = { number: number; base: { sha: string }; head: { sha: string } };
export type ReviewEvent = "APPROVE" | "COMMENT" | "REQUEST_CHANGES";
export type Conclusion = "success" | "failure";

export type AppCredentials = { apiUrl: string; appId: number; privateKey: KeyObject };

type InstallationToken = { token: string; expires_at: string };

const CHECK_NAME = "Sentinel";
const PAGE_SIZE = 100;
const REQUEST_TIMEOUT_MS = 30_000;
// A checkout uses its token for as long as git may take, and the clocks can differ.
const TOKEN_RESERVE_MS = GIT_TIMEOUT_MS + 60_000;

/** GitHub as the app itself, which can only list its installations and sign in to one. */
export class GitHubApp {
  readonly #credentials: AppCredentials;
  readonly #clock: Clock;

  constructor(credentials: AppCredentials, clock: Clock) {
    this.#credentials = credentials;
    this.#clock = clock;
  }

  installations(): Promise<Installation[]> {
    return allPages((query) => this.#request("GET", `/app/installations?${query}`));
  }

  installation({ id }: Installation): InstallationClient {
    return new InstallationClient(this.#credentials, this.#clock, () =>
      this.#request("POST", `/app/installations/${id}/access_tokens`),
    );
  }

  #request<T>(method: string, path: string): Promise<T> {
    return request(this.#credentials.apiUrl, this.#jwt(), method, path);
  }

  #jwt(): string {
    const now = Math.floor(this.#clock.now() / 1000);
    const encode = (part: object) => Buffer.from(JSON.stringify(part)).toString("base64url");
    // GitHub advises a start one minute in the past against clock drift, and allows ten minutes.
    const claims = { iat: now - 60, exp: now + 9 * 60, iss: String(this.#credentials.appId) };
    const unsigned = `${encode({ alg: "RS256", typ: "JWT" })}.${encode(claims)}`;
    const signature = createSign("RSA-SHA256").update(unsigned).sign(this.#credentials.privateKey);
    return `${unsigned}.${signature.toString("base64url")}`;
  }
}

/** GitHub as one installation, limited to the repositories selected for it. */
export class InstallationClient {
  readonly #apiUrl: string;
  readonly #appId: number;
  readonly #clock: Clock;
  readonly #signIn: () => Promise<InstallationToken>;
  #token: InstallationToken | undefined;

  constructor(
    { apiUrl, appId }: AppCredentials,
    clock: Clock,
    signIn: () => Promise<InstallationToken>,
  ) {
    this.#apiUrl = apiUrl;
    this.#appId = appId;
    this.#clock = clock;
    this.#signIn = signIn;
  }

  /** A token is valid for one hour, and the reviews of one poll can take longer. */
  async token(): Promise<string> {
    const needed = this.#clock.now() + TOKEN_RESERVE_MS;
    if (!this.#token || Date.parse(this.#token.expires_at) <= needed) {
      this.#token = await this.#signIn();
    }
    return this.#token.token;
  }

  repositories(): Promise<Repository[]> {
    return allPages(async (query) => {
      const path = `/installation/repositories?${query}`;
      return (await this.#request<{ repositories: Repository[] }>("GET", path)).repositories;
    });
  }

  openPullRequests(repository: Repository): Promise<PullRequest[]> {
    const path = `/repos/${repository.full_name}/pulls?state=open`;
    return allPages((query) => this.#request("GET", `${path}&${query}`));
  }

  async postReview(
    repository: Repository,
    pull: PullRequest,
    review: { event: ReviewEvent; body: string },
  ): Promise<void> {
    const path = `/repos/${repository.full_name}/pulls/${pull.number}/reviews`;
    await this.#request("POST", path, { commit_id: pull.head.sha, ...review });
  }

  /** Counts Sentinel's own check only: another app can set one under the same name. */
  async hasCompletedCheck(repository: Repository, commit: string): Promise<boolean> {
    const path = `/repos/${repository.full_name}/commits/${commit}/check-runs`;
    const query = new URLSearchParams({ check_name: CHECK_NAME, app_id: String(this.#appId) });
    const { check_runs } = await this.#request<{ check_runs: { status: string }[] }>(
      "GET",
      `${path}?${query}`,
    );
    return check_runs.some(({ status }) => status === "completed");
  }

  async setCheck(
    repository: Repository,
    commit: string,
    check: { conclusion: Conclusion; title: string; summary: string },
  ): Promise<void> {
    const { conclusion, title, summary } = check;
    await this.#request("POST", `/repos/${repository.full_name}/check-runs`, {
      name: CHECK_NAME,
      head_sha: commit,
      status: "completed",
      conclusion,
      output: { title, summary },
    });
  }

  async #request<T>(method: string, path: string, body?: object): Promise<T> {
    return request(this.#apiUrl, await this.token(), method, path, body);
  }
}

async function allPages<T>(fetchPage: (query: string) => Promise<T[]>): Promise<T[]> {
  const all: T[] = [];
  for (let page = 1; ; page += 1) {
    const entries = await fetchPage(`per_page=${PAGE_SIZE}&page=${page}`);
    all.push(...entries);
    if (entries.length < PAGE_SIZE) return all;
  }
}

async function request<T>(
  apiUrl: string,
  credential: string,
  method: string,
  path: string,
  body?: object,
): Promise<T> {
  const response = await fetch(`${apiUrl}${path}`, {
    method,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${credential}`,
      "user-agent": "sentinel",
      "x-github-api-version": "2022-11-28",
    },
    body: body ? JSON.stringify(body) : null,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`GitHub answered ${response.status} to ${method} ${path}`);
  }
  return (await response.json()) as T;
}
