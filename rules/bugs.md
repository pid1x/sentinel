# Bugs

Does the changed code do what it is meant to do?

Report a finding when you can name the **trigger** (the input, state or sequence) and the **wrong outcome**. Every finding is raised as a blocker, so follow the trigger through the code until the outcome is certain. A suspicion without a trigger stays out.

- **Wrong result**: off-by-one, inverted condition, wrong operator, swapped arguments, a stale variable after a rename, a collection changed while it is iterated.
- **Unhandled absence**: null, undefined, an empty collection, a missing key or a variable unset on one path reaches code that needs a value.
- **Error path**: a swallowed failure, state left half-written, a retry that repeats a side effect, a `finally` that discards the error in flight.
- **Concurrency**: check-then-act on shared state, a missing await, an order nothing guarantees.
- **Numbers and limits**: overflow, a lossy conversion, division by zero, binary floating point for money, time zones, encoding, the last page of a paginated result.
- **Broken caller**: code outside the diff still relies on the old signature, return shape, default or event. Stored data and messages in the old format count as callers.
- **Unreleased resource**: a file, connection, lock or subscription stays open on some path, usually the error path.
- **Endless wait**: a call that leaves the process, or a wait for a lock, has no timeout from the code, the client or its defaults; a loop or recursion has an input that never reaches its exit.
- **Unbounded growth**: a cache, list or table that grows with use has no limit or purge; a query loads a result whose size nothing bounds.

Name `path:line`, the trigger and the wrong outcome.
