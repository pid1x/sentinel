import { createPublicKey, generateKeyPairSync, verify } from "node:crypto";
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";

export type FakePull = { number: number; title: string; base: string; head: string };
export type FakeRepository = { name: string; cloneUrl: string; pulls: FakePull[] };
export type FakeInstallation = { id: number; account: string; repositories: FakeRepository[] };

export type PostedReview = {
  repository: string;
  pull: number;
  commit_id: string;
  event: string;
  body: string;
};
export type CheckRun = {
  repository: string;
  app: { id: number };
  name: string;
  head_sha: string;
  status: string;
  conclusion: string | null;
  output: { title: string; summary: string };
};

type Reply = { status: number; body: unknown };

const MAX_JWT_SECONDS = 600;

/**
 * The part of GitHub's REST API that Sentinel uses, over real HTTP.
 * Shapes, defaults and refusals follow https://docs.github.com/en/rest.
 */
export class FakeGitHub {
  readonly appId = 4711;
  readonly privateKey: string;
  installations: FakeInstallation[] = [];
  reviews: PostedReview[] = [];
  checks: CheckRun[] = [];
  /** Every request as `METHOD /path`, in order. */
  requests: string[] = [];

  get polls(): number {
    return this.requests.filter((route) => route === "GET /app/installations").length;
  }

  /** Requests answered with a 500, matched against `METHOD /path`. */
  broken: RegExp | undefined;

  readonly #publicKey: string;
  readonly #now: () => number;
  readonly #server: Server;
  readonly #tokens = new Map<string, { installation: number; expires: number }>();

  constructor(now: () => number) {
    this.#now = now;
    const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    this.privateKey = privateKey.export({ type: "pkcs1", format: "pem" }).toString();
    this.#publicKey = createPublicKey(privateKey)
      .export({ type: "spki", format: "pem" })
      .toString();
    this.#server = createServer(async (request, response) => {
      const { status, body } = await this.#answer(request);
      response.writeHead(status, { "content-type": "application/json" });
      response.end(JSON.stringify(body));
    });
  }

  get url(): string {
    return `http://127.0.0.1:${(this.#server.address() as AddressInfo).port}`;
  }

  async listen(): Promise<void> {
    await new Promise<void>((resolve) => this.#server.listen(0, "127.0.0.1", resolve));
  }

  async close(): Promise<void> {
    this.#server.closeAllConnections();
    await new Promise((resolve) => this.#server.close(resolve));
  }

  async #answer(request: IncomingMessage): Promise<Reply> {
    const url = new URL(request.url ?? "/", this.url);
    const route = `${request.method} ${url.pathname}`;
    this.requests.push(route);

    let text = "";
    for await (const chunk of request) text += chunk;
    const body = text === "" ? {} : JSON.parse(text);

    if (this.broken?.test(route)) return { status: 500, body: { message: "Server Error" } };

    const credential = /^Bearer (.+)$/.exec(request.headers.authorization ?? "")?.[1] ?? "";
    if (url.pathname.startsWith("/app/")) return this.#answerApp(route, url, credential);

    const token = this.#tokens.get(credential);
    if (!token || token.expires <= this.#now()) {
      return { status: 401, body: { message: "Bad credentials" } };
    }
    const installation = this.installations.find(({ id }) => id === token.installation);
    if (!installation) return { status: 404, body: { message: "Not Found" } };
    return this.#answerInstallation(route, url, body, installation);
  }

  #answerApp(route: string, url: URL, jwt: string): Reply {
    if (!this.#isValidJwt(jwt)) {
      return { status: 401, body: { message: "A JSON web token could not be decoded" } };
    }
    if (route === "GET /app/installations") {
      const all = this.installations.map(({ id, account }) => ({
        id,
        account: { login: account },
      }));
      return { status: 200, body: page(all, url) };
    }
    const id = Number(/^POST \/app\/installations\/(\d+)\/access_tokens$/.exec(route)?.[1]);
    if (this.installations.some((installation) => installation.id === id)) {
      const token = `installation-${id}-${this.#tokens.size + 1}`;
      const expires = this.#now() + 60 * 60 * 1000;
      this.#tokens.set(token, { installation: id, expires });
      return { status: 201, body: { token, expires_at: new Date(expires).toISOString() } };
    }
    return { status: 404, body: { message: "Not Found" } };
  }

  #answerInstallation(
    route: string,
    url: URL,
    // biome-ignore lint/suspicious/noExplicitAny: a request body as it arrives
    body: any,
    installation: FakeInstallation,
  ): Reply {
    if (route === "GET /installation/repositories") {
      const all = installation.repositories.map((repository) => ({
        name: repository.name,
        full_name: `${installation.account}/${repository.name}`,
        owner: { login: installation.account },
        clone_url: repository.cloneUrl,
      }));
      return {
        status: 200,
        body: { total_count: all.length, repositories: page(all, url) },
      };
    }

    const [, method, owner, name, path] =
      /^(\w+) \/repos\/([^/]+)\/([^/]+)\/(.+)$/.exec(route) ?? [];
    const repository = installation.repositories.find((candidate) => candidate.name === name);
    if (!repository || owner !== installation.account) {
      return { status: 404, body: { message: "Not Found" } };
    }
    const fullName = `${owner}/${name}`;

    if (method === "GET" && path === "pulls") {
      const all = repository.pulls.map(({ number, title, base, head }) => ({
        number,
        title,
        state: "open",
        base: { ref: "main", sha: base },
        head: { ref: `change-${number}`, sha: head },
      }));
      return { status: 200, body: page(all, url) };
    }

    const commit = /^commits\/([0-9a-f]{40})\/check-runs$/.exec(path ?? "")?.[1];
    if (method === "GET" && commit) {
      const wantedName = url.searchParams.get("check_name");
      const wantedApp = url.searchParams.get("app_id");
      const found = this.checks.filter(
        (check) =>
          check.repository === fullName &&
          check.head_sha === commit &&
          (wantedName === null || check.name === wantedName) &&
          (wantedApp === null || String(check.app.id) === wantedApp),
      );
      return { status: 200, body: { total_count: found.length, check_runs: page(found, url) } };
    }

    const pull = Number(/^pulls\/(\d+)\/reviews$/.exec(path ?? "")?.[1]);
    if (method === "POST" && repository.pulls.some(({ number }) => number === pull)) {
      if (!["APPROVE", "REQUEST_CHANGES", "COMMENT"].includes(body.event) || !body.body) {
        return { status: 422, body: { message: "Unprocessable Entity" } };
      }
      this.reviews.push({ repository: fullName, pull, ...body });
      return { status: 200, body: { id: this.reviews.length } };
    }

    if (method === "POST" && path === "check-runs") {
      if (!body.name || !body.head_sha || (body.status === "completed" && !body.conclusion)) {
        return { status: 422, body: { message: "Invalid request" } };
      }
      this.checks.push({ repository: fullName, app: { id: this.appId }, ...body });
      return { status: 201, body: { id: this.checks.length } };
    }

    return { status: 404, body: { message: "Not Found" } };
  }

  #isValidJwt(jwt: string): boolean {
    const [header = "", payload = "", signature = ""] = jwt.split(".");
    const signed = Buffer.from(`${header}.${payload}`);
    if (!verify("RSA-SHA256", signed, this.#publicKey, Buffer.from(signature, "base64url"))) {
      return false;
    }
    const { alg } = JSON.parse(Buffer.from(header, "base64url").toString());
    const { iss, iat, exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    const now = this.#now() / 1000;
    return (
      alg === "RS256" &&
      String(iss) === String(this.appId) &&
      iat <= now &&
      exp > now &&
      exp - now <= MAX_JWT_SECONDS
    );
  }
}

/** GitHub returns 30 entries a page unless asked for more, and never more than 100. */
function page<T>(all: T[], url: URL): T[] {
  const size = Math.min(Number(url.searchParams.get("per_page") ?? 30), 100);
  const number = Number(url.searchParams.get("page") ?? 1);
  return all.slice((number - 1) * size, number * size);
}
