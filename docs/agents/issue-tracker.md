# Issue tracker: Linear, with GitHub for reports from outside

Planning for this repository lives in Linear, in the team **Sentinel**. Linear is not publicly readable. Use the Linear MCP tools for all operations; a session without them cannot reach the tracker and says so instead of falling back to GitHub.

GitHub issues on this repository are public and take reports and requests from people outside the project.

## Private and public

- **Linear holds the work in progress**: specs, tickets, wayfinding maps, research findings and the discussion behind a decision.
- **The repository holds the outcome**: a final product decision is published as an ADR under `docs/adr/`, after the owner has reviewed it.
- **Deployment, client and cost decisions stay in Linear.** They are never published.
- Research findings are attached to their ticket as a file. They are not pushed as a branch.

## Conventions

- **Create an issue**: `CreateIssue` with `team: {"key": "SEN"}`, `title` and `description`.
- **Read an issue**: `RetrieveEntities` with type `Issue` and the identifier (`SEN-<n>`). It returns a summary unless `selectByType` names the fields: `description`, `comments`, `labels`, `status`, `parentIssue`, `subIssues`, `relations`. The result also holds the UUID (`id`) that the writing tools expect.
- **List issues**: `ListIssues` with the view `Team`, the team's UUID and a `filter`, for example `{"labels": {"$any": "ready-for-agent"}}`. Results are paginated.
- **Make an issue a sub-issue of a parent**: pass `parent` with the parent's UUID to `CreateIssue` or `UpdateIssue`.
- **Blocking**: Linear's native relation. Pass `isBlockedBy` or `isBlocking` with the other issue's UUID, in `relationships` on `CreateIssue` or in `issueRelations` on `UpdateIssue`. Read it from the `relations` field. A ticket is unblocked when every issue blocking it is done or cancelled.
- **Comment on an issue**: `PostComment` with `body` and the issue as `target`.
- **Apply or remove labels**: `labels` on `UpdateIssue`, a list of `add` and `remove` operations. Labels not named stay.
- **Close**: post the explanation with `PostComment`, then set the state `Done` with `UpdateIssue`. Use the state `Canceled` for work that is dropped.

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
- **Child ticket**: a sub-issue of the map (`parent`), labelled `wayfinder:<type>` with `research`, `prototype`, `grilling` or `task`.
- **Blocking**: see **Blocking** under Conventions.
- **Frontier query**: `RetrieveEntities` on the map, selecting for its `subIssues` the `identifier`, `status`, `assignee` and `relations` with the `status` of each related issue. Keep unassigned issues in the states Backlog or Todo and drop any with an open `blockedBy` issue. The lowest identifier wins.
- **Claim**: `UpdateIssue` with the user's UUID from `GetCurrentUser` as `assignee` and the state `In Progress`, the session's first write.
- **Resolve**: `PostComment` with the answer, then `UpdateIssue` with the state `Done`, then add a context pointer (gist and link) under the map's `## Decisions so far` heading with a `patch` operation on `description`.
- **Research**: the subagent writes its findings to a file under the git-ignored `.scratch/research/`. The session uploads that file to the ticket (`PrepareFileUpload`, a PUT of the file, then `CreateAttachmentFromUpload`) and posts the short answer as the resolution comment.
