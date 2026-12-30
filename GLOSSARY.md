# Sentinel

Sentinel reviews pull requests and posts its judgement back to the pull request.

## Language

**Review**:
Sentinel's complete judgement of one pull request, made of the **Findings** of every **Axis** and one **Verdict**.
_Avoid_: Code review, check, scan

**Axis**:
One of the four separate examinations that make up a **Review**: Bugs, Standards, Security and Spec.
_Avoid_: Dimension, category, check

**Reviewer**:
The agent that applies one **Axis** to a pull request and returns that axis's **Findings**.
_Avoid_: Sub-agent, checker, bot

**Verifier**:
The agent that tries to refute the **Blockers** the **Reviewers** raised, before the **Review** is posted.
_Avoid_: Second reviewer, judge, validator

**Spec**:
The **Axis** that asks whether a pull request does what its title and body say, and only that.
_Avoid_: Scope check, ticket check

**Base rules**:
The rules Sentinel ships with for each **Axis**.
_Avoid_: Default rules, core rules

**Repo rules**:
The rules a reviewed repository keeps for itself, applied together with the **Base rules**.
_Avoid_: Custom rules, overrides

**Repo context**:
A fact a reviewed repository documents about a specific place in its code. A **Reviewer** weighs it, and the **Base rules** stay active.
_Avoid_: Exception, waiver, suppression

**Finding**:
A single objection one **Axis** raises against a pull request.
_Avoid_: Issue, comment, violation

**Blocker**:
A **Finding** that has to be resolved before the pull request is merged.
_Avoid_: Critical, error, must-fix

**Optional finding**:
A **Finding** the author may leave unresolved.
_Avoid_: Nit, warning, suggestion

**Unconfirmed finding**:
A **Finding** raised as a **Blocker** that the **Verifier** could neither confirm nor refute. It does not block the merge.
_Avoid_: Possible blocker, suspicion

**Verdict**:
The overall outcome of a **Review**: approve, comment or request changes.
_Avoid_: Result, decision, status
