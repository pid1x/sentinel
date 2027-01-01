/**
 * @typedef {{ line: number, kind: "name" | "path" | "email" | "hidden" | "session", match: string }} Violation
 */

const HOME_PATH = /(?:\/Users|\/home|[A-Za-z]:\\Users)[/\\][A-Za-z0-9._-]+/g;

// The last label starts with a letter, as every top-level domain does. That leaves out a package
// version such as `widgets@2.6.12`, which Dependabot writes into its commit messages.
const EMAIL = /[A-Za-z0-9._%+-]+@(?:[A-Za-z0-9-]+\.)+[A-Za-z][A-Za-z0-9-]+/g;
const IMPERSONAL_EMAIL =
  /^(?:noreply@|git@|support@github\.com$)|@(?:users\.noreply\.github\.com|example\.(?:com|org|net))$/i;

// Bidirectional controls, zero-width characters and Unicode tag characters:
// they change what a reader sees or hide text from a reader, and an agent still reads them.
const HIDDEN = /[\u061C\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF\u{E0000}-\u{E007F}]/gu;

const SESSION_LINK = /https:\/\/claude\.ai\/code\/session_[A-Za-z0-9_-]+/g;

/**
 * Finds content that must stay out of a public repository.
 *
 * @param {string} text
 * @param {string[]} denylist names that must not appear, matched whatever their case
 * @returns {Violation[]}
 */
export function findViolations(text, denylist = []) {
  /** @type {Violation[]} */
  const violations = [];

  text.split("\n").forEach((content, index) => {
    const line = index + 1;
    const lowered = content.toLowerCase();

    for (const name of denylist) {
      const at = lowered.indexOf(name.toLowerCase());
      if (at !== -1) {
        violations.push({ line, kind: "name", match: content.slice(at, at + name.length) });
      }
    }

    for (const found of content.matchAll(HOME_PATH)) {
      violations.push({ line, kind: "path", match: found[0] });
    }

    for (const found of content.matchAll(EMAIL)) {
      if (!IMPERSONAL_EMAIL.test(found[0])) {
        violations.push({ line, kind: "email", match: found[0] });
      }
    }

    for (const found of content.matchAll(HIDDEN)) {
      const code = found[0].codePointAt(0)?.toString(16).toUpperCase().padStart(4, "0");
      violations.push({ line, kind: "hidden", match: `U+${code}` });
    }

    for (const found of content.matchAll(SESSION_LINK)) {
      violations.push({ line, kind: "session", match: found[0] });
    }
  });

  return violations;
}

/**
 * Reads the private denylist: one name per line, `#` starts a comment.
 * The file lives outside the repository so the names stay private.
 *
 * @param {NodeJS.ProcessEnv} env
 * @returns {Promise<string[]>}
 */
async function readDenylist(env) {
  const { readFile } = await import("node:fs/promises");
  const { homedir } = await import("node:os");
  const { join } = await import("node:path");
  const file = env.SENTINEL_DENYLIST ?? join(homedir(), ".config", "sentinel", "denylist.txt");

  try {
    const content = await readFile(file, "utf8");
    return content
      .split("\n")
      .map((entry) => entry.trim())
      .filter((entry) => entry !== "" && !entry.startsWith("#"));
  } catch {
    console.error(`public-check: no denylist at ${file}, so names were not checked.`);
    return [];
  }
}

/**
 * Lines a diff adds, each with its file and its line number in the new file.
 *
 * @param {string} diff output of `git diff` or `git show` with `--unified=0`
 * @returns {{ file: string, line: number, content: string }[]}
 */
function addedLines(diff) {
  const added = [];
  let file = "";
  let line = 0;

  for (const row of diff.split("\n")) {
    if (row.startsWith("+++ ")) {
      file = row.slice(4).replace(/^b\//, "");
    } else if (row.startsWith("@@")) {
      line = Number(/\+(\d+)/.exec(row)?.[1] ?? 0);
    } else if (row.startsWith("+")) {
      added.push({ file, line, content: row.slice(1) });
      line += 1;
    }
  }

  return added;
}

const SCANNED_PATHS = [
  "--",
  ".",
  ":!package-lock.json",
  // Holds the invented names, paths and addresses the tests feed in.
  ":!scripts/public-check.test.mjs",
];

async function main() {
  const [mode, messageFile, head] = process.argv.slice(2);
  const denylist = await readDenylist(process.env);
  /** @type {string[]} */
  const reports = [];

  const { execFileSync } = await import("node:child_process");
  /** @param {string[]} args */
  const git = (args) =>
    execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  /** @param {string} revision */
  const isCommit = (revision) => {
    try {
      execFileSync("git", ["cat-file", "-e", `${revision}^{commit}`], { stdio: "ignore" });
      return true;
    } catch {
      return false;
    }
  };
  /**
   * @param {string} diff
   * @param {string} [prefix]
   */
  const reportDiff = (diff, prefix = "") => {
    for (const { file, line, content } of addedLines(diff)) {
      for (const violation of findViolations(content, denylist)) {
        reports.push(`${prefix}${file}:${line} ${violation.kind} "${violation.match}"`);
      }
    }
  };

  if (mode === "--staged") {
    reportDiff(git(["diff", "--cached", "--unified=0", "--no-color", ...SCANNED_PATHS]));
  } else if (mode === "--range" && messageFile && head) {
    // Each commit on its own, for CI: a line that a later commit removes stays in the history.
    // The base is all zeros when a push has no earlier commit, and missing from the checkout
    // after a force-push. Both read the whole history.
    const range = isCommit(messageFile) ? `${messageFile}..${head}` : head;
    const commits = git(["log", "--format=%H", range]);
    for (const commit of commits.split("\n").filter(Boolean)) {
      // For a merge, --remerge-diff shows only what the merge itself changed.
      const show = ["show", "--format=", "--unified=0", "--no-color", "--remerge-diff"];
      reportDiff(git([...show, commit, ...SCANNED_PATHS]), `commit ${commit.slice(0, 8)} `);
      const message = git(["log", "-1", "--format=%B", commit]);
      for (const violation of findViolations(message, denylist)) {
        reports.push(
          `commit ${commit.slice(0, 8)} message:${violation.line} ${violation.kind} "${violation.match}"`,
        );
      }
    }
  } else if (mode === "--message" && messageFile) {
    const { readFile } = await import("node:fs/promises");
    const message = (await readFile(messageFile, "utf8"))
      .split("\n")
      .filter((row) => !row.startsWith("#"))
      .join("\n");
    for (const violation of findViolations(message, denylist)) {
      reports.push(`commit message:${violation.line} ${violation.kind} "${violation.match}"`);
    }
  } else {
    console.error("usage: public-check.mjs --staged | --message <file> | --range <base> <head>");
    process.exit(2);
  }

  if (reports.length > 0) {
    console.error("public-check: this must stay out of a public repository:");
    for (const report of reports) console.error(`  ${report}`);
    process.exit(1);
  }
}

if (import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  await main();
}
