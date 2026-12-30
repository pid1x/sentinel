import { type RunReviewer, review, type Verdict } from "../engine/engine.ts";
import { errorMessage } from "../error-message.ts";
import { withCheckout } from "./checkout.ts";
import type { Clock } from "./clock.ts";
import { readConfig, readPrivateKey } from "./config.ts";
import {
  type Conclusion,
  GitHubApp,
  type InstallationClient,
  type PullRequest,
  type Repository,
  type ReviewEvent,
} from "./github.ts";
import { checkTitle, reviewBody } from "./review-text.ts";

/**
 * A comment fails the check, so that a green one always means that all four axes were reviewed.
 * GitHub lets `neutral` and `skipped` pass a required check, so neither is used.
 */
const OUTCOMES: Record<Verdict, { event: ReviewEvent; conclusion: Conclusion }> = {
  approve: { event: "APPROVE", conclusion: "success" },
  comment: { event: "COMMENT", conclusion: "failure" },
  "request-changes": { event: "REQUEST_CHANGES", conclusion: "failure" },
};

export type SentinelOptions = {
  env: NodeJS.ProcessEnv;
  clock: Clock;
  runReviewer: RunReviewer;
};

export type Sentinel = {
  /** Ends polling. Resolves once a poll in progress has ended. */
  stop(): Promise<void>;
};

/** Starts polling. Rejects on invalid settings, before the first request to GitHub. */
export async function startSentinel({
  env,
  clock,
  runReviewer,
}: SentinelOptions): Promise<Sentinel> {
  const config = await readConfig(env);
  const privateKey = await readPrivateKey(env);
  const app = new GitHubApp(
    { apiUrl: config.githubApiUrl, appId: config.appId, privateKey },
    clock,
  );
  const stopped = new AbortController();

  const poll = async () => {
    for (const installation of await app.installations()) {
      if (!config.accounts.has(installation.account.login.toLowerCase())) continue;
      await attempt(installation.account.login, async () => {
        const github = app.installation(installation);
        for (const repository of await github.repositories()) {
          await attempt(repository.full_name, () =>
            reviewRepository(github, repository, runReviewer),
          );
        }
      });
    }
  };
  const loop = (async () => {
    while (!stopped.signal.aborted) {
      await attempt("Poll", poll);
      await clock.sleep(config.pollIntervalSeconds * 1000, stopped.signal);
    }
  })();

  return {
    stop: () => {
      stopped.abort();
      return loop;
    },
  };
}

async function reviewRepository(
  github: InstallationClient,
  repository: Repository,
  runReviewer: RunReviewer,
): Promise<void> {
  for (const pull of await github.openPullRequests(repository)) {
    await attempt(nameOf(repository, pull), () =>
      reviewPullRequest(github, repository, pull, runReviewer),
    );
  }
}

async function reviewPullRequest(
  github: InstallationClient,
  repository: Repository,
  pull: PullRequest,
  runReviewer: RunReviewer,
): Promise<void> {
  const base = pull.base.sha;
  const head = pull.head.sha;
  if (await github.hasCompletedCheck(repository, head)) return;

  const source = { cloneUrl: repository.clone_url, token: await github.token(), base, head };
  const result = await withCheckout(source, (checkout) =>
    review({ checkout, base, head }, runReviewer),
  );
  for (const { axis, failure } of result.axes) {
    if (failure) {
      console.error(`${nameOf(repository, pull)}, ${axis}: ${failure}`);
    }
  }

  const { event, conclusion } = OUTCOMES[result.verdict];
  const body = reviewBody(result);
  await github.postReview(repository, pull, { event, body });
  await github.setCheck(repository, head, { conclusion, title: checkTitle(result), summary: body });
}

function nameOf(repository: Repository, pull: PullRequest): string {
  return `${repository.full_name} pull request ${pull.number}`;
}

/** Keeps a failure in one place from ending the work on the others. The next poll tries again. */
async function attempt(what: string, action: () => Promise<void>): Promise<void> {
  try {
    await action();
  } catch (error) {
    console.error(`${what}:`, errorMessage(error));
  }
}
