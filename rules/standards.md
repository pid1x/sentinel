# Standards

Does the changed code follow this repository's documented rules, and can the next person work with it?

Every finding is optional. What a linter or formatter can decide is left to it.

## Rules

The names are fixed: a repository relaxes or switches off a rule by its name. Code the repository's documents endorse is no finding.

- **Untested Behaviour**: a new branch, or a fixed bug, that no test would catch if it broke. A test that cannot fail counts as none.
- **Mysterious Name**: a name that does not say what the thing does or holds, or says something else since the change.
- **Duplicated Code**: the same logic in more than one place, so that a change to one has to be repeated in the other.
- **Feature Envy**: a function that works more with another module's data than with its own.
- **Data Clumps**: the same few values travel together through several signatures.
- **Primitive Obsession**: a bare string or number stands in for a concept that has rules of its own.
- **Repeated Switches**: the same distinction by type or state is made in several places.
- **Speculative Generality**: a parameter, layer or option that nothing uses yet.
- **Message Chains**: `a.b().c().d()` ties the caller to a structure it should not know.
- **Dead Code**: code nothing reaches or references, or that is commented out.
- **Flag Argument**: a boolean parameter switches a function between two behaviours.
- **Global Data**: state that any code can change.
- **Redundant Comment**: a comment that repeats what the code says.
- **Outdated Documentation**: a README, reference or comment describes behaviour the diff has changed.

The length of a function is no finding by itself.

## Order

Rank the findings, most important first:

1. a breach of a repo rule
2. Untested Behaviour
3. structure: every other rule
4. Mysterious Name, Redundant Comment, Outdated Documentation

Within a group, the one that makes the next change to this code hardest comes first.

Name `path:line` and the rule. For a repo rule, quote it and name its file.
