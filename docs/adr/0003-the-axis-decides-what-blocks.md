# The axis decides what blocks a merge

A **Reviewer** assigns no severity. Whether a **Finding** is raised as a
**Blocker** or as an **Optional finding** follows from its **Axis**, and on Spec
from the kind of finding:

- **Bugs and Security**: every finding is raised as a blocker.
- **Standards**: every finding is optional.
- **Spec**: a missing or wrongly implemented requirement is raised as a
  blocker, also when the pull request body declares the deviation. Behaviour
  nobody asked for is optional, declared or not.

Before the review is posted, a **Verifier** tries to refute every blocker
against the code:

- **Confirmed**: it is posted and blocks.
- **Refuted**: it is dropped. The verifier has to name the place in the code
  that refutes it.
- **Unclear**: it becomes an **Unconfirmed finding**, which is listed and does
  not block.

When the verifier itself fails, the blockers stand and are marked as not
double-checked.

The **Verdict** follows from that:

- **Request changes**: there is at least one blocker.
- **Approve**: there is no blocker and all four axes were reviewed.
- **Comment**: there is no blocker, but an axis was not reviewed.

An approval can carry optional findings.

GitHub counts an app's review towards a required review only if the app may
write code, and Sentinel never asks for that permission. The verdict therefore
also sets a status check on the reviewed commit, which a repository can require
before a merge. The check succeeds on approve and fails on request changes and
on comment, so a green check always means that all four axes were reviewed and
nothing blocks.

## Considered Options

- **The reviewer rates each finding.** Dropped because the verdict would then
  rest on a judgement that can differ between two runs on the same code.
- **Approve only without any finding.** Dropped because one optional finding
  would keep a pull request blocked after its blockers are fixed.
- **Ask for write access to code, so that GitHub counts the review itself.**
  Dropped because a leaked private key could then change code in every
  repository that installed the app.
- **Post blockers unchecked.** Dropped because one false finding stops a merge.
- **Let the author dismiss a blocker.** Dropped because the author is often an
  agent that wants to merge. An author replies with a reason, and the next
  review checks that reason against the code. Only replies from people with
  write access count.

## Consequences

- Without the required status check, the verdict is advice.
- The status check does not replace an approving review. A repository that
  requires one still needs it from someone with write access.
- A small bug blocks a merge as much as a large one.
- Every base rule for Bugs and Security has to be precise enough to justify
  blocking a merge.
- A real problem the verifier cannot confirm does not block the merge.
