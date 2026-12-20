# Issue tracker: Linear, with GitHub for reports from outside

Planning for this repository lives in Linear, in the team **Sentinel**. Linear is not publicly readable. Use the Linear MCP tools for all operations; a session without them cannot reach the tracker and says so instead of falling back to GitHub.

GitHub issues on this repository are public and take reports and requests from people outside the project.

## Private and public

- **Linear holds the work in progress**: specs, tickets, wayfinding maps, research findings and the discussion behind a decision.
- **The repository holds the outcome**: a final product decision is published as an ADR under `docs/adr/`, after the owner has reviewed it.
- **Deployment, client and cost decisions stay in Linear.** They are never published.
- Research findings are attached to their ticket as a file. They are not pushed as a branch.

## Conventions

- **Create an issue**: `save_issue` with `team: "Sentinel"`, `title` and `description`.
- **Read an issue**: `get_issue` with the identifier (`SEN-<n>`). Its discussion comes from `list_comments`.
- **List issues**: `list_issues` with `team: "Sentinel"` and `label`, `state`, `assignee` or `parentId` filters. Results are paginated.
- **Make an issue a sub-issue of a parent**: pass `parentId` to `save_issue`.
- **Blocking**: Linear's native relation. Pass `blockedBy` or `blocks` to `save_issue`. Read it with `get_issue` and `includeRelations: true`. A ticket is unblocked when every issue blocking it is done or cancelled.
- **Comment on an issue**: `save_comment` with `issueId` and `body`.
- **Apply or remove labels**: `addLabels` and `removeLabels` on `save_issue`. The `labels` field replaces the whole set.
- **Close**: post the explanation with `save_comment`, then set `state: "Done"` with `save_issue`. Use `state: "Canceled"` for work that is dropped.

## When a skill says "publish to the issue tracker"

Create a Linear issue in the team Sentinel.

## When a skill says "fetch the relevant ticket"

Read it as in **Read an issue** above. A reference of the form `#<n>` is a public GitHub issue: read it with `gh issue view <n> --json number,title,body,labels,comments`.

## Reports from outside

Public GitHub issues are triaged with the labels in `triage-labels.md`. A report that becomes planned work gets a Linear issue that links back to it; the GitHub issue stays open until the work ships.

**PRs as a request surface: no.**

## Wayfinding operations

Used by `/wayfinder`. The **map** is a single issue with **child** issues as tickets.

- **Map**: a single issue labelled `wayfinder:map`, holding the Destination, Notes, Decisions so far, Not yet specified and Out of scope.
- **Child ticket**: a sub-issue of the map (`parentId`), labelled `wayfinder:<type>` with `research`, `prototype`, `grilling` or `task`.
- **Blocking**: see **Blocking** under Conventions.
- **Frontier query**: `list_issues` with `parentId: <map>` and `assignee: "null"`, keeping issues in the states Backlog or Todo. For each, `get_issue` with `includeRelations: true` and drop any with an open blocker. The lowest identifier wins.
- **Claim**: `save_issue` with `assignee: "me"` and `state: "In Progress"`, the session's first write.
- **Resolve**: `save_comment` with the answer, then `save_issue` with `state: "Done"`, then add a context pointer (gist and link) under the map's `## Decisions so far` heading with a `patch`.
- **Research**: the subagent writes its findings to a file under the git-ignored `.scratch/research/`. The session uploads that file to the ticket (`prepare_attachment_upload`, then `create_attachment_from_upload`) and posts the short answer as the resolution comment.
