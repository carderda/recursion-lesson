# Glossary

The words this project uses, and the ones it avoids.

- call: one run of the function; one node in the tree. Not "frame", "invocation".
- call tree: every call for fib(n), children under the call that made them.
- repeated call: a call with the same n as an earlier one.
- cache: the saved answers (a dictionary). On the page say "cache". Say "memoization" at most once, at the end, as the name for it.
- open call: a call that has started but not finished.
- time: number of calls so far.
- space: open calls plus saved answers at that moment. Never promise the cache saves space.
- replay: step-by-step drawing of one run on the time-and-space graph.
- rule: the learner's own steps for fib, written in any words. Not "algorithm", "plan".
- reading: what Claude says each line of the rule does, and when (always, if it's saved, if it isn't, otherwise). It is never a correction.
- blocks: the draggable pieces that make the cache rule (pseudocode or Python form).
- stuck: two wrong tries on one question, or the learner pressing "Stuck?".
- hint ladder: 3 hints in order: a guiding question, then the relevant part lights up, then a worked mini-case. Never states the answer outright.
- step: one lesson screen; there are 7.
