# Coding standards

Applied at review. A linter, hook or CI job enforces whatever it can; this file holds the rest.

## Design

- **A deployment configures itself through one file outside every repository.** `sentinel.example.json` shows its settings. Credentials stay out of that file and come from environment variables or key files. `.env.example` lists every variable the code reads. Code, tests and docs name no account, host or key of a deployment.
- **Each axis reports its own findings under its own heading.** Findings stay unmerged and unranked across axes.

## Filler

Every sentence states a fact, a rule or an instruction the reader can use. Filler is a sentence that does none of these. This holds for code comments, docs, issues and commit messages. Flag a sentence that only:

- announces what is about to be said
- praises the project or the reader
- hedges a claim that could be checked instead
- repeats the heading or the previous sentence in other words
- closes a section with a summary or a slogan
