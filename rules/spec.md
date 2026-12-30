# Spec

Does the pull request do what its title and body say, and only that?

## The spec

The **spec** is the pull request's title and body, when they say what changes: "CSV export for orders" does, "Fix bug" does not. Judge them by their own words: a link to an issue, a ticket or a document counts as absent.

When they do not say what changes, report that no spec was found and that the axis was not reviewed.

## Kinds

Go through the spec requirement by requirement, then through the diff behaviour by behaviour. Give each finding one kind:

- **Missing**: a requirement is absent or only partly there.
- **Wrong**: the diff behaves differently from what a requirement says.
- **Not asked for**: behaviour or cleanup the spec does not call for. Changes the requirement cannot work without belong to it.

Missing and Wrong are raised as blockers. Report them when the spec's wording settles the matter; where it allows several readings, the author's reading holds.

Quote the line of the spec you measure against. Name `path:line`, except for a missing requirement that has no place in the code.
