# The axis decides what blocks a merge

A **Reviewer** assigns no severity. Whether a **Finding** is a **Blocker** or
an **Optional finding** follows from its **Axis**, and on Spec from the kind of finding:

- **Bugs and Security**: every finding is a blocker.
- **Standards**: every finding is optional.
- **Spec**: a missing or wrongly implemented requirement is a blocker. Behaviour
  nobody asked for is optional, also when the pull request body declares it.

The **Verdict** follows from that:

- **Request changes**: there is at least one blocker.
- **Approve**: there is no blocker and all four axes were reviewed.
- **Comment**: there is no blocker, but an axis was not reviewed.

An approval can carry optional findings. Where a branch requires reviews, GitHub
keeps a pull request blocked until the reviewer who requested changes approves
it. A comment would leave it blocked after every blocker is fixed.

## Considered Options

- **The reviewer rates each finding.** Dropped because the verdict would then
  rest on a judgement that can differ between two runs on the same code.
- **Approve only without any finding.** Dropped because one optional finding
  would keep a pull request blocked after its blockers are fixed.

## Consequences

- A small bug blocks a merge as much as a large one.
- Every base rule for Bugs and Security has to be precise enough to justify
  blocking a merge.
