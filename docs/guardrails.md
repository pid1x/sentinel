# Guardrails

This repository is public and most of its code is written by coding agents. These checks keep private material, unsafe dependencies and unsafe workflows out of it. Each entry names what the check catches and where it is configured.

A check that runs on a developer's machine can be skipped: `git commit --no-verify` bypasses a hook, and some agent commands commit with hooks switched off. Every local check therefore runs again in CI, and CI is a required status check on `main`.

## On every commit

Configured in `.githooks/`. `npm install` points git at that folder.

| Check                                | Catches                                                                                                                                                  |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gitleaks`                           | Secrets such as tokens and private keys in staged changes.                                                                                               |
| `scripts/public-check.mjs --staged`  | In added lines: names from a private denylist, home directory paths, personal email addresses, invisible Unicode characters and links to agent sessions. |
| `scripts/public-check.mjs --message` | The same in the commit message.                                                                                                                          |

The denylist holds names that must never appear, such as clients and employers. It lives outside the repository, at the path in `$SENTINEL_DENYLIST` or `~/.config/sentinel/denylist.txt`, so the names themselves stay private.

Invisible characters are bidirectional controls, zero-width characters and Unicode tag characters. A reviewer does not see them and an agent still reads them, which makes them a way to hide instructions in a file such as `AGENTS.md`.

## On every push and pull request

Configured in `.github/workflows/check.yml`. Each job is its own status check on the pull request.

| Job                              | Check                              | Catches                                                                                                                                                                                                                                                                                                 |
| -------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| every job that installs packages | `npm ci --ignore-scripts`          | A dependency that runs code at install time. The lockfile is read-only during the install.                                                                                                                                                                                                              |
| `dependencies`                   | `npm audit signatures`             | A package whose registry signature or provenance does not verify.                                                                                                                                                                                                                                       |
| `public-content`                 | `scripts/public-check.mjs --range` | Everything the two `public-check` hooks catch, in each commit and commit message of the push or pull request, including lines a later commit removes. After a force-push it reads the whole history. The private denylist is not available in CI, so names are checked on the developer's machine only. |
| `secrets`                        | `gitleaks`                         | Secrets in the whole history of the checked commit. The version and its checksum are pinned in the workflow; Dependabot does not update them.                                                                                                                                                           |
| `lint`                           | `biome ci`                         | Lint and format errors.                                                                                                                                                                                                                                                                                 |
| `typecheck`                      | `tsc`                              | Type errors.                                                                                                                                                                                                                                                                                            |
| `test`                           | `node --test`                      | Failing tests.                                                                                                                                                                                                                                                                                          |
| `workflows`                      | `zizmor`                           | Unsafe workflow files: injected expressions, excessive token permissions, actions pinned to a tag.                                                                                                                                                                                                      |

Workflow rules that the checks rely on:

- Each action is pinned to a full commit SHA, with the version as a comment.
- The workflow token is read-only (`permissions: contents: read`).
- A value from the event reaches a script through `env`, never through `${{ }}` inside `run`.
- Checkouts do not keep credentials (`persist-credentials: false`).

## Dependencies

| Setting                       | Effect                                                                                                                                                                        |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.npmrc`: `min-release-age=7` | npm installs a version only after it has been public for seven days. A package registered under a name an agent invented, or a hijacked release, has to survive a week first. |
| `.npmrc`: `allow-git=none`    | A dependency cannot come from a git URL.                                                                                                                                      |
| `.github/dependabot.yml`      | Weekly update pull requests for npm packages and actions, with the same seven-day wait. Security updates skip the wait.                                                       |

A new dependency needs a reason in the pull request. Check that the package exists under exactly that name and is the one meant.

## Repository settings on GitHub

- Secret scanning and push protection.
- Dependabot alerts and security updates.
- Private vulnerability reporting; see `SECURITY.md`.
- Only collaborators with write access can open pull requests. Anyone can open an issue.
- A ruleset on `main`: no deletion, no force-push, the CI jobs as required status checks.
- Actions: a workflow from any outside contributor waits for approval, the default token is read-only, a workflow cannot create or approve a pull request, and every action must be pinned to a commit SHA.

## Agent settings

`.claude/settings.json` switches off the session link that Claude Code would add to commit messages. The link points into a private working session.

## Adding a check

A rule that a tool can decide gets a check here: a lint rule, a hook or a CI step. `CODING_STANDARDS.md` holds only what needs judgement.
