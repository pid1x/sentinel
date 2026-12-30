import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { AXES, type Axis, type ReviewerFinding, type SpecKind } from "../engine/engine.ts";
import { git } from "../testing/local-repository.ts";
import { setUp } from "../testing/setup.ts";

const finding = (kind?: SpecKind): ReviewerFinding => ({
  rule: "Wrong result",
  title: "Price is doubled",
  text: "Every order costs twice as much.",
  place: { path: "price.ts", line: 1 },
  ...(kind && { kind }),
});

// Each test has its own GitHub, clock and directory, so they can run at the same time.
describe("one poll", { concurrency: true, timeout: 20_000 }, () => {
  test("approves a pull request without blockers and sets a green check on its commit", async (t) => {
    const { github, pull, firstPoll } = await setUp(t);

    await firstPoll();

    assert.deepEqual(
      github.reviews.map(({ repository, pull, commit_id, event }) => [
        repository,
        pull,
        commit_id,
        event,
      ]),
      [["acme/widgets", 7, pull.head, "APPROVE"]],
    );
    assert.deepEqual(
      github.checks.map(({ head_sha, status, conclusion }) => [head_sha, status, conclusion]),
      [[pull.head, "completed", "success"]],
    );
  });

  test("polls again once the configured interval has passed", async (t) => {
    const { github, clock, config, firstPoll } = await setUp(t);
    config.pollIntervalSeconds = 90;

    await firstPoll();
    clock.advance(89_000);
    await clock.untilAsleep();
    assert.equal(github.polls, 1);

    clock.advance(1_000);
    await clock.untilAsleep();
    assert.equal(github.polls, 2);
  });

  test("does not review a commit with a completed check again", async (t) => {
    const { github, firstPoll, nextPoll } = await setUp(t);

    await firstPoll();
    await nextPoll();

    assert.equal(github.reviews.length, 1);
    assert.equal(github.checks.length, 1);
  });

  test("reviews a commit whose only check of that name comes from another app", async (t) => {
    const { github, pull, firstPoll } = await setUp(t);
    github.checks.push({
      repository: "acme/widgets",
      app: { id: 99 },
      name: "Sentinel",
      head_sha: pull.head,
      status: "completed",
      conclusion: "success",
      output: { title: "", summary: "" },
    });

    await firstPoll();

    assert.equal(github.reviews.length, 1);
  });

  test("leaves an installation outside the allowlist alone", async (t) => {
    const { github, tasks, widgets, firstPoll } = await setUp(t);
    github.installations = [{ id: 2, account: "stranger", repositories: [widgets] }];

    await firstPoll();

    assert.deepEqual([tasks, github.reviews, github.checks], [[], [], []]);
    assert.deepEqual(github.requests, ["GET /app/installations"]);
  });

  test("reviews nothing when the allowlist is empty", async (t) => {
    const { github, config, tasks, firstPoll } = await setUp(t);
    config.accounts = {};

    await firstPoll();

    assert.deepEqual([tasks, github.reviews, github.checks], [[], [], []]);
  });

  test("matches an allowed account whatever its case, as GitHub does", async (t) => {
    const { github, config, firstPoll } = await setUp(t);
    config.accounts = { ACME: {} };

    await firstPoll();

    assert.equal(github.reviews.length, 1);
  });

  const outcomes: [Axis, SpecKind | undefined, string, string][] = [
    ["bugs", undefined, "REQUEST_CHANGES", "failure"],
    ["security", undefined, "REQUEST_CHANGES", "failure"],
    ["standards", undefined, "APPROVE", "success"],
    ["spec", "missing", "REQUEST_CHANGES", "failure"],
    ["spec", "wrong", "REQUEST_CHANGES", "failure"],
    ["spec", "not-asked-for", "APPROVE", "success"],
  ];
  for (const [axis, kind, event, conclusion] of outcomes) {
    test(`a finding on ${axis}${kind ? ` of the kind ${kind}` : ""} leads to ${event}`, async (t) => {
      const { github, outputs, firstPoll } = await setUp(t);
      outputs[axis] = { reviewed: true, findings: [finding(kind)] };

      await firstPoll();

      assert.equal(github.reviews[0]?.event, event);
      assert.equal(github.checks[0]?.conclusion, conclusion);
      assert.match(github.reviews[0]?.body ?? "", /Price is doubled.*price\.ts:1/);
    });
  }

  const notReviewed = {
    "says it did not review": { reviewed: false, findings: [] },
    "does not say whether it reviewed": { findings: [] },
    fails: new Error("The agent ended early"),
  };
  for (const [situation, output] of Object.entries(notReviewed)) {
    test(`comments and names the axis when a reviewer ${situation}`, async (t) => {
      const { github, outputs, firstPoll } = await setUp(t);
      outputs.security = output;

      await firstPoll();

      assert.equal(github.reviews[0]?.event, "COMMENT");
      assert.match(github.reviews[0]?.body ?? "", /Security\n+Not reviewed/);
      assert.equal(github.checks[0]?.conclusion, "failure");
      assert.equal(github.checks[0]?.output.title, "Not reviewed: Security");
    });
  }

  test("requests changes for a blocker also when another axis was not reviewed", async (t) => {
    const { github, outputs, firstPoll } = await setUp(t);
    outputs.bugs = { reviewed: true, findings: [finding()] };
    outputs.spec = { reviewed: false, findings: [] };

    await firstPoll();

    assert.equal(github.reviews[0]?.event, "REQUEST_CHANGES");
    assert.equal(github.checks[0]?.conclusion, "failure");
    assert.match(github.checks[0]?.output.title ?? "", /Not reviewed: Spec/);
  });

  test("gives the reviewers the head commit checked out, with the base and no history", async (t) => {
    const { older, pull, tasks, whileReviewing, firstPoll } = await setUp(t);
    const seen: unknown[] = [];
    whileReviewing(({ checkout, base, head }) => {
      seen.push({
        price: readFileSync(join(checkout, "price.ts"), "utf8"),
        diff: git(checkout, "diff", "--name-only", base, head),
        commits: git(checkout, "rev-list", base, head).split("\n").sort(),
      });
    });

    await firstPoll();

    const expected = {
      price: "export const price = 2;\n",
      diff: "price.ts",
      commits: [pull.base, pull.head].sort(),
    };
    assert.deepEqual(seen, [expected, expected, expected, expected]);
    assert.ok(!expected.commits.includes(older));
    assert.deepEqual(tasks.map(({ axis }) => axis).sort(), [
      "bugs",
      "security",
      "spec",
      "standards",
    ]);
  });

  test("deletes the checkout after the review, also when every reviewer failed", async (t) => {
    const { outputs, tasks, firstPoll } = await setUp(t);
    for (const axis of AXES) {
      outputs[axis] = new Error("The agent ended early");
    }

    await firstPoll();

    assert.equal(tasks.length, 4);
    for (const { checkout } of tasks) assert.equal(existsSync(checkout), false);
  });

  test("reviews the other pull requests when one cannot be fetched, and tries that one again", async (t) => {
    const { github, widgets, pull, firstPoll, nextPoll } = await setUp(t);
    const gone = { number: 6, title: "Gone", base: pull.base, head: "0".repeat(39).concat("1") };
    widgets.pulls = [gone, pull];

    await firstPoll();
    assert.deepEqual(
      github.reviews.map((review) => review.pull),
      [7],
    );

    gone.head = pull.base;
    await nextPoll();
    assert.deepEqual(
      github.reviews.map((review) => review.pull),
      [7, 6],
    );
  });

  test("polls again after GitHub failed to answer", async (t) => {
    const { github, firstPoll, nextPoll } = await setUp(t);
    github.broken = /installations$/;
    await firstPoll();
    assert.equal(github.reviews.length, 0);

    github.broken = undefined;
    await nextPoll();
    assert.equal(github.reviews.length, 1);
  });

  test("finds a pull request beyond the first page", async (t) => {
    const { github, widgets, pull, firstPoll } = await setUp(t);
    const reviewed = Array.from({ length: 100 }, (_, index) => ({ ...pull, number: 100 + index }));
    const last = { ...pull, number: 300, head: pull.base };
    widgets.pulls = [...reviewed, last];

    await firstPoll();

    assert.ok(github.reviews.some((review) => review.pull === 300));
  });

  test("signs in again when a review outlasts the installation's login", async (t) => {
    const { github, clock, whileReviewing, firstPoll } = await setUp(t);
    whileReviewing(({ axis }) => {
      if (axis === "bugs") clock.advance(61 * 60 * 1000);
    });

    await firstPoll();

    assert.equal(github.reviews.length, 1);
    assert.equal(github.checks.length, 1);
  });
});

describe("start", { concurrency: true, timeout: 20_000 }, () => {
  const invalid: [string, Record<string, unknown>, RegExp][] = [
    ["a misspelt setting", { acounts: {} }, /acounts: unknown setting/],
    ["no allowlist", { accounts: undefined }, /accounts: expected/],
    ["an allowlist that is a list", { accounts: ["acme"] }, /accounts: expected/],
    [
      "a setting on an account it does not know",
      { accounts: { acme: { retention: 7 } } },
      /accounts\.acme\.retention: unknown setting/,
    ],
    ["an interval of zero", { pollIntervalSeconds: 0 }, /pollIntervalSeconds: expected/],
    ["an interval as text", { pollIntervalSeconds: "60" }, /pollIntervalSeconds: expected/],
    ["no app id", { appId: undefined }, /appId: expected/],
    ["an API address that is no address", { githubApiUrl: "github" }, /githubApiUrl: expected/],
  ];
  for (const [situation, change, place] of invalid) {
    test(`is refused for ${situation}, and names the file and the place`, async (t) => {
      const { github, config, configFile, start } = await setUp(t);
      Object.assign(config, change);

      await assert.rejects(start(), (error: Error) => {
        assert.match(error.message, place);
        assert.ok(error.message.includes(configFile));
        return true;
      });
      assert.deepEqual(github.requests, []);
    });
  }

  test("is refused for a file that is not JSON", async (t) => {
    const { configFile, startWith } = await setUp(t);

    await assert.rejects(startWith('{ "appId": 1, }'), (error: Error) =>
      error.message.includes(configFile),
    );
  });

  test("is refused without a configuration file", async (t) => {
    const { env, start } = await setUp(t);
    delete env.SENTINEL_CONFIG;

    await assert.rejects(start(), /SENTINEL_CONFIG/);
  });

  test("is refused without a private key, and with one that cannot be read", async (t) => {
    const { env, start } = await setUp(t);
    env.SENTINEL_PRIVATE_KEY = "not a key";
    await assert.rejects(start(), /SENTINEL_PRIVATE_KEY: /);

    delete env.SENTINEL_PRIVATE_KEY;
    await assert.rejects(start(), /SENTINEL_PRIVATE_KEY_FILE/);
  });

  test("takes the private key from a file", async (t) => {
    const { directory, github, env, firstPoll } = await setUp(t);
    env.SENTINEL_PRIVATE_KEY_FILE = join(directory, "app-key");
    writeFileSync(env.SENTINEL_PRIVATE_KEY_FILE, github.privateKey);
    delete env.SENTINEL_PRIVATE_KEY;

    await firstPoll();

    assert.equal(github.reviews.length, 1);
  });

  test("polls once a minute when no interval is set", async (t) => {
    const { github, config, firstPoll, nextPoll } = await setUp(t);
    delete config.pollIntervalSeconds;

    await firstPoll();
    await nextPoll();

    assert.equal(github.polls, 2);
  });
});
