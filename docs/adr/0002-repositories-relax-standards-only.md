  # Repositories relax standards only

**Repo rules** can add to every **Axis**, but relax or switch off **Base rules**
on the Standards axis only. Standards are matters of taste that a team settles
for itself. A repository that could silence Bugs, Security or Spec would get an
approval that says nothing about them.

**Repo context** is weighed on every axis and switches nothing off.

Both are prose in `CODING_STANDARDS.md` and `CONTRIBUTING.md`, read from the
base branch, so that a pull request cannot rewrite the rules it is reviewed
against.

## Considered Options

- **Every base rule can be overridden.** Dropped because one sentence could
  switch off a security check for the whole repository.
- **No base rule can be relaxed.** Dropped because Sentinel would keep reporting
  patterns a team has chosen on purpose.
- **A folder and format of Sentinel's own.** Dropped because a second place for
  rules would drift from the first. The price is that each **Reviewer** decides
  from prose which sentences concern its axis, and can get that wrong.
