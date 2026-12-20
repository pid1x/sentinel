# Sentinel

A pull request reviewer with four axes: bugs, standards, security and spec.

## Where things are

- `CODING_STANDARDS.md`: design constraints and the filler rule, applied at review.
- `docs/guardrails.md`: every check that protects this public repository, and where each is configured. Read it before changing a hook, a workflow, `.npmrc` or a dependency.

## Skills

When a skill fits the task, run it. They come from `mattpocock/skills`, and the two marked * from `pid1x/skills`. Install either set with `npx skills@latest add <owner>/skills`.

- **Planning**: `wayfinder`, `grilling`, `domain-modeling`, `research`, `prototype`
- **Building**: `tdd`, `codebase-design`, `diagnosing-bugs`
- **Review and delivery**: `code-review`, `pr-review`*, `pr`, `retro`
- **Text an agent reads**: `writing-for-agents`
- **Reports from outside**: `triage`
- **Diagrams**: `diagram`*

## Public

Everything written here is public: files, commits, commit messages, branch names, issues and comments. Before writing or pushing any of them, check all four:

- **English.** The same holds for anything else that leaves a working session, such as a board or document on an outside service, whatever language the session is held in.
- **Invented names only.** Examples and fixtures use made-up names such as `acme/widgets`. Customers, employers, colleagues and private repositories go unnamed.
- **Synthetic review output only.** Sample findings are written for the purpose, never copied from a review of private code.
- **Placeholders for anything machine-specific.** Secrets, tokens, hostnames, local paths and email addresses appear as placeholders such as `<token>`.

## Agent skills

### Issue tracker

Planning lives in Linear, team Sentinel, and is private. Public GitHub issues take reports from outside. Final product decisions are published as ADRs. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage labels, each named after its role. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repository root. See `docs/agents/domain.md`.
