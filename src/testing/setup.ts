import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestContext } from "node:test";
import { type Sentinel, startSentinel } from "../app/sentinel.ts";
import type { Axis, ReviewerOutput, ReviewerTask, RunReviewer } from "../engine/engine.ts";
import { FakeClock } from "./fake-clock.ts";
import { FakeGitHub } from "./fake-github.ts";
import { LocalRepository } from "./local-repository.ts";

export type PreparedOutput = ReviewerOutput | Error;

/** Everything around Sentinel for one test: GitHub, a clock, a repository and a configuration file. */
export async function setUp(t: TestContext) {
  const directory = mkdtempSync(join(tmpdir(), "sentinel-test-"));
  const clock = new FakeClock();
  const github = new FakeGitHub(() => clock.now());
  await github.listen();

  const repository = new LocalRepository(join(directory, "widgets"));
  const older = repository.commit({ "README.md": "Widgets\n" });
  const base = repository.commit({ "price.ts": "export const price = 1;\n" });
  const head = repository.commit({ "price.ts": "export const price = 2;\n" });
  const pull = { number: 7, title: "Raise the price", base, head };
  const widgets = { name: "widgets", cloneUrl: repository.cloneUrl, pulls: [pull] };
  github.installations = [{ id: 1, account: "acme", repositories: [widgets] }];

  const configFile = join(directory, "sentinel.json");
  const config: Record<string, unknown> = {
    githubApiUrl: github.url,
    appId: github.appId,
    pollIntervalSeconds: 60,
    accounts: { acme: {} },
  };
  const env: NodeJS.ProcessEnv = {
    SENTINEL_CONFIG: configFile,
    SENTINEL_PRIVATE_KEY: github.privateKey,
  };

  /** What each reviewer returns. An axis left alone is reviewed and has no findings. */
  const outputs: Partial<Record<Axis, PreparedOutput>> = {};
  const tasks: ReviewerTask[] = [];
  const observers: ((task: ReviewerTask) => void)[] = [];
  const runReviewer: RunReviewer = async (task) => {
    tasks.push(task);
    for (const observe of observers) observe(task);
    const output = outputs[task.axis] ?? { reviewed: true, findings: [] };
    if (output instanceof Error) throw output;
    return output;
  };

  const running: Sentinel[] = [];
  const startWith = async (configText: string) => {
    writeFileSync(configFile, configText);
    const sentinel = await startSentinel({ env, clock, runReviewer });
    running.push(sentinel);
  };
  const start = () => startWith(JSON.stringify(config));

  t.after(async () => {
    try {
      for (const sentinel of running) await sentinel.stop();
    } finally {
      // An open server would keep the test process alive.
      await github.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });

  return {
    directory,
    clock,
    github,
    widgets,
    pull,
    older,
    config,
    configFile,
    env,
    outputs,
    tasks,
    /** Runs while a reviewer has the checkout in front of it. */
    whileReviewing: (observe: (task: ReviewerTask) => void) => observers.push(observe),
    start,
    startWith,
    /** Starts Sentinel and waits until its first poll has ended. */
    firstPoll: async () => {
      await start();
      await clock.untilAsleep();
    },
    nextPoll: async () => {
      clock.advance(60_000);
      await clock.untilAsleep();
    },
  };
}
