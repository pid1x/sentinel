# Spec

Does the pull request do what was asked, and only that?

## The spec

The first that exists is the **spec**:

1. the issue the pull request links or closes
2. the pull request's title and body, when they say what changes: "CSV export for orders" does, "Fix bug" does not

With neither, report that no spec was found and that the axis was not reviewed.

When an issue exists, it is the measure. The pull request body is then the author's reading of it.

## Kinds

Go through the spec requirement by requirement, then through the diff behaviour by behaviour. Give each finding one kind:

- **Missing**: a requirement is absent or only partly there.
- **Wrong**: the diff behaves differently from what a requirement says, also when the body declares the deviation.
- **Not asked for**: behaviour or cleanup the spec does not call for. Changes the requirement cannot work without belong to it.
- **Declared but uncovered**: the body announces behaviour that the issue does not mention.

Missing and Wrong are raised as blockers. Report them when the spec's wording settles the matter; where it allows several readings, the author's reading holds.

Quote the line of the spec you measure against. Name `path:line`, except for a missing requirement that has no place in the code.
