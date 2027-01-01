import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { findViolations } from "./public-check.mjs";

test("reports a denylisted name whatever its case", () => {
  const text = "Fix the import\nRolled out for ACME Corp last week";

  assert.deepEqual(findViolations(text, ["Acme Corp"]), [
    { line: 2, kind: "name", match: "ACME Corp" },
  ]);
});

test("reports a home directory path on macOS, Linux and Windows", () => {
  const text = [
    "cd /Users/jane/work/sentinel",
    "log at /home/jane/.cache/run.log",
    "open C:\\Users\\jane\\sentinel",
  ].join("\n");

  assert.deepEqual(findViolations(text), [
    { line: 1, kind: "path", match: "/Users/jane" },
    { line: 2, kind: "path", match: "/home/jane" },
    { line: 3, kind: "path", match: "C:\\Users\\jane" },
  ]);
});

test("accepts a home directory written as a placeholder", () => {
  assert.deepEqual(findViolations("cd /Users/<name>/work and ~/work"), []);
});

test("reports an email address", () => {
  assert.deepEqual(findViolations("Reported by jane.doe@acme-corp.io yesterday"), [
    { line: 1, kind: "email", match: "jane.doe@acme-corp.io" },
  ]);
});

test("accepts addresses that identify no person", () => {
  const text = [
    "Co-Authored-By: Claude <noreply@anthropic.com>",
    "author 1234+octocat@users.noreply.github.com",
    "write to someone@example.com",
    "git clone git@github.com:acme/widgets.git",
    "Signed-off-by: dependabot[bot] <support@github.com>",
  ].join("\n");

  assert.deepEqual(findViolations(text), []);
});

test("accepts a package name with its version", () => {
  const text = [
    "https://github.com/acme/widgets/commits/@acme/widgets@2.6.12/packages",
    "npm install widgets@1.0.0-beta.1",
  ].join("\n");

  assert.deepEqual(findViolations(text), []);
});

test("reports characters a reader cannot see", () => {
  const text = ["ok \u202Edesrever", "zero\u200Bwidth", "tag \u{E0041}", "plain"].join("\n");

  assert.deepEqual(findViolations(text), [
    { line: 1, kind: "hidden", match: "U+202E" },
    { line: 2, kind: "hidden", match: "U+200B" },
    { line: 3, kind: "hidden", match: "U+E0041" },
  ]);
});

test("reports a link to an agent session", () => {
  assert.deepEqual(findViolations("Claude-Session: https://claude.ai/code/session_01AbC"), [
    { line: 1, kind: "session", match: "https://claude.ai/code/session_01AbC" },
  ]);
});

const SCRIPT = fileURLToPath(new URL("./public-check.mjs", import.meta.url));
const NO_COMMIT = "0".repeat(40);

/**
 * A throwaway git repository with a way to commit a file and to check a range.
 *
 * @param {import("node:test").TestContext} t
 */
function repository(t) {
  const cwd = mkdtempSync(join(tmpdir(), "public-check-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));

  /** @param {string[]} args */
  const git = (...args) => {
    const settings = ["user.name=Jane", "user.email=jane@example.com", "commit.gpgsign=false"];
    const config = [...settings, "core.hooksPath=.no-hooks"].flatMap((entry) => ["-c", entry]);
    return execFileSync("git", [...config, ...args], { cwd, encoding: "utf8" }).trim();
  };
  git("init", "--quiet", "--initial-branch=main");

  return {
    git,
    /** @param {string} content @param {string} message @param {string} [file] */
    commit(content, message, file = "notes.txt") {
      writeFileSync(join(cwd, file), content);
      git("add", ".");
      git("commit", "--quiet", "-m", message);
      return git("rev-parse", "HEAD");
    },
    /** @param {string} base @param {string} head */
    check(base, head) {
      const env = { ...process.env, SENTINEL_DENYLIST: join(cwd, "no-denylist") };
      return spawnSync(process.execPath, [SCRIPT, "--range", base, head], {
        cwd,
        env,
        encoding: "utf8",
      });
    },
  };
}

test("--range reports a line that a later commit removes", (t) => {
  const { commit, check } = repository(t);
  const base = commit("clean\n", "Start");
  const leak = commit("clean\n/Users/jane/work\n", "Add a path");
  const head = commit("clean\n", "Remove the path");

  const { status, stderr } = check(base, head);

  assert.equal(status, 1);
  assert.ok(stderr.includes(`commit ${leak.slice(0, 8)} notes.txt:2 path "/Users/jane"`), stderr);
});

test("--range reports a commit message", (t) => {
  const { commit, check } = repository(t);
  const base = commit("one\n", "Start");
  const head = commit("two\n", "Copy from /home/jane/work");

  const { status, stderr } = check(base, head);

  assert.equal(status, 1);
  assert.match(stderr, /message:1 path "\/home\/jane"/);
});

test("--range leaves out what the base already contains", (t) => {
  const { commit, check } = repository(t);
  const base = commit("/Users/jane/work\n", "Start");
  const head = commit("/Users/jane/work\nclean\n", "Add a line");

  const { status, stderr } = check(base, head);

  assert.equal(status, 0, stderr);
});

test("--range reads the first commit when there is no base", (t) => {
  const { commit, check } = repository(t);
  const head = commit("/Users/jane/work\n", "Start");

  const { status, stderr } = check(NO_COMMIT, head);

  assert.equal(status, 1);
  assert.match(stderr, /notes\.txt:1 path/);
});

test("--range reports a line that only a merge commit adds", (t) => {
  const { commit, check, git } = repository(t);
  const base = commit("start\n", "Start");
  git("switch", "--quiet", "-c", "topic");
  commit("topic\n", "Add a topic file", "topic.txt");
  git("switch", "--quiet", "main");
  commit("main\n", "Add a main file", "main.txt");
  git("merge", "--quiet", "--no-ff", "--no-commit", "topic");
  const head = commit("start\n/Users/jane/work\n", "Merge the topic");

  const { status, stderr } = check(base, head);

  assert.equal(status, 1);
  assert.match(stderr, /notes\.txt:2 path/);
});

test("--range reads the whole history when the base is gone after a force-push", (t) => {
  const { commit, check } = repository(t);
  commit("/Users/jane/work\n", "Start");
  const head = commit("clean\n", "Remove the path");

  const { status, stderr } = check("1".repeat(40), head);

  assert.equal(status, 1);
  assert.match(stderr, /notes\.txt:1 path "\/Users\/jane"/);
});
