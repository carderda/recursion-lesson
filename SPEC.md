# Recursion lesson spec (RL)

Tests cite IDs in their names. PRs list `Implements: <IDs>`.

## GOAL
One small interactive lesson, live at a public URL (no login) by Thu 17 Dec 2026 evening Yogyakarta time (UTC+7), for Carson to put in his Brilliant CS Learning Designer application (form closes Fri 18 Dec). Teaches one idea in 5-10 minutes: a recursive fib repeats work, a cache removes the repeats. The learner already writes loops and ifs, so Python is assumed. Top rule: low cognitive load, one question on screen at a time, nothing blames the learner. Carson must be able to explain every part in an interview.
Look and layout: reuse the prototype exactly as the visual reference: ~/projects/recursion-proto/index.html (layout B, "the tree is the page"). Code is a thin strip at the top, the call tree fills the page, the question card is pinned under the call it asks about, the replay graph runs along the bottom. Black and white, boxed notebook style, JetBrains Mono plus STIX Two Text, dot-grid ground, 2px ink borders, hard offset shadows only, light only, no accent colour. Variants A and C from the prototype are dropped.
Works on phones (down to 390px wide, no sideways scroll); the prototype's small-screen layout is the starting point.

## OUT OF SCOPE
Accounts, saving progress, a second lesson, backtracking or other DP content, a Big-O notation lesson, analytics, an admin view, any AI-generated puzzles, a speed setting, video.

## GLOSSARY (write to CONTEXT.md)
- call: one run of the function; one node in the tree. Not "frame", "invocation".
- call tree: every call for fib(n), children under the call that made them.
- repeated call: a call with the same n as an earlier one.
- cache: the saved answers (a dictionary). On the page say "cache". Say "memoization" at most once, at the end, as the name for it.
- open call: a call that has started but not finished.
- time: number of calls so far.
- space: open calls plus saved answers at that moment. Never promise the cache saves space.
- replay: step-by-step drawing of one run on the time-and-space graph.
- blocks: the draggable pieces that make the cache rule (pseudocode or Python form).
- stuck: two wrong tries on one question, or the learner pressing "Stuck?".
- hint ladder: 3 hints in order: a guiding question, then the relevant part lights up, then a worked mini-case. Never states the answer outright.
- step: one lesson screen; there are 7.

## LESSON ORDER (7 steps)
1 Predict how many calls fib(5) makes, then expand the tree to count them (15).
2 "Have we seen fib(3) before?" on a repeated call.
3 Build the cache rule from blocks, with a pseudocode / Python toggle.
4 Pseudocode path only: write it as Python with light guidance. Every path ends with their real code run in the browser.
5 Replay their own run against no cache on the graph.
6 Predict the space peak for fib(6), with vs without a cache.
7 In your own words: why does the cache save work? (the one Claude call)

## SLICES

## M1 Foundation
**RL-M1-01** Scaffold and shell
- Vite + React + TypeScript (same stack as P1), test runner, CI that runs the tests, Netlify config, README stub, shell with fonts/ground/layout B regions, hash route per step (#step=3) so headless runs can jump.
- Acceptance: local dev server loads the shell; at 390px wide no horizontal scroll; CI green. No accounts or seeded users needed.
- mode: AFK, blocked-by: none, parallel-safe: no.

**RL-M1-02** Trace engine
- Pure TypeScript. Runs fib(n) with and without a cache and records every call: its n, its place in the tree, time so far, open calls, saved answers, space. Reference: the run() function in the prototype.
- Acceptance: fib(5) = 15 calls without, 9 with; fib(6) = 25 without, 11 with; peak space 5 and 5 for fib(5), 6 and 6 for fib(6). Numbers come from running the code, never hardcoded.
- mode: AFK, critical: yes, blocked-by: RL-M1-01, parallel-safe: yes.

**RL-M1-03** Call tree
- Draws the tree from a trace. Click a call to expand its children; node states: not yet run, run, current, repeated. A current-call input lights one node. Prototype tree is the reference.
- Acceptance: headless: click the root, children appear; clicking all gives 15 nodes for fib(5); lit node matches the input.
- mode: AFK, blocked-by: RL-M1-02, parallel-safe: no.

## M2 Steps 1-2
**RL-M2-01** Lesson runner
- Holds the current step, shows a small "step n of 7", keeps earlier working visible (never hides the step needed to understand this one), no persistence between visits, no back-button need.
- Acceptance: headless: steps advance in order only after a correct answer; #step=n jumps for tests.
- mode: AFK, blocked-by: RL-M1-01, parallel-safe: yes.

**RL-M2-02** Hint ladder and wrong-answer messages
- Shared component. Stuck rule as in the glossary. Each question supplies its own 3 hints and a specific message per likely wrong answer, all pre-written. Tone: plain, never "wrong, you should know", never blame.
- Acceptance: unit tests: 2 wrong tries opens hint 1; "Stuck?" opens hint 1; hints advance 1-2-3; hint 3 does not print the final answer.
- mode: AFK, blocked-by: RL-M2-01, parallel-safe: yes.

**RL-M2-03** Step 1: predict, then count
- Options include "5" (counted n), plus at least two other wrong options, each with a message naming the likely thought. Then the learner expands the tree and the count climbs to the real number from the engine.
- Acceptance: headless: pick wrong, read the message; pick right, expand all, counter reads 15. Copy reviewed by Carson (see HITL below).
- mode: HITL (wording), blocked-by: RL-M1-03, RL-M2-02, parallel-safe: no.

**RL-M2-04** Step 2: seen it before?
- Pinned card under the first repeated call (fib(3)); yes/no. "No" gets the nudge from the prototype, then lets them try again. Shows "call N" labels on the two matching nodes as the prototype does.
- Acceptance: headless: answer no, see nudge; answer yes, both calls highlighted.
- mode: AFK, blocked-by: RL-M2-03, parallel-safe: no.

## M3 Cache rule and code
**RL-M3-01** Blocks
- Four plain-English blocks form the cache rule (check if saved, otherwise work it out, save it, return it). Drag to order, or tap a block then tap a slot (touch and keyboard). A deterministic checker accepts only valid orders; each common wrong order gets its own message (never checks the cache; saves before it has an answer).
- Acceptance: test enumerates all orders of the blocks and lists exactly the accepted ones; headless on a phone-width viewport can complete it by tapping.
- mode: AFK, blocked-by: RL-M2-02, parallel-safe: yes.

**RL-M3-02** Pseudocode / Python toggle
- Same blocks shown as plain-English pseudocode or Python lines. Default pseudocode. Stays on whatever the learner chose, can be flipped any time, never changes the correct order.
- Acceptance: headless: flip, order kept, text changes. The pseudocode and Python of each block say the same thing.
- mode: AFK, blocked-by: RL-M3-01, parallel-safe: no.

**RL-M3-03** Python runner
- Loads Pyodide in the background from the first screen (pinned version), runs the learner's Python in a Web Worker with a 2-second limit, and returns: the result, the call count, and a per-call trace (n, depth, cache size). The skeleton is fixed and defines the cache dictionary; the learner supplies only the cache lines. Pass for fib(5): result 5 and 9 calls or fewer. Pre-written plain message for each failure: wrong result, too many calls (cache never used), error (with the line), timeout, and Pyodide failed to load.
- Acceptance: fixtures: a good solution passes; a no-cache solution fails with the "too many calls" message; a syntax error shows the line; an infinite loop times out; none of them freeze the page.
- mode: AFK, critical: yes, blocked-by: RL-M1-01, parallel-safe: yes.

**RL-M3-04** Step 4: write it as Python
- Pseudocode path only: shows the order they built, the fixed skeleton, an editor for the cache lines, a Run button, and light guidance (one hint ladder, 3 hints). Python-blocks path skips the writing; its assembled code goes through the same runner automatically. Both paths end with the same pass result and the real trace.
- Acceptance: headless, both paths: reaches step 5 with a passing trace; the pseudocode path cannot pass with no-cache code.
- mode: AFK, blocked-by: RL-M3-02, RL-M3-03, parallel-safe: no.

**RL-M3-05** Step 3: write the rule in your own words
- The learner writes the cache rule as free pseudocode, in any form. One Claude call labels what each line does (what it does, such as works it out, saves, returns, something else, no step or unclear; and when: always, if it's saved, if it isn't, otherwise). Claude never adds, reorders or corrects a step. The page shows how each line was read; code then runs those steps as written, mistakes included, and picks a pre-written message. Unclear lines are asked about, never skipped. The blocks from RL-M3-01 are the way on when Claude can't be reached, or after hint 3. In step 4 the learner sees their own lines.
- Acceptance: unit: every order of steps does here what it does in real Python; a bad reply from Claude is never patched up. Headless at both widths: a wrong rule gets its message, the same rule fixed reaches step 4 with their own words; with the function down, the blocks still reach step 4. Live: `scripts/try-rules.mjs` on the sample rules, no wrong rule passes.
- mode: HITL (wording), critical: yes, blocked-by: RL-M3-01, RL-M3-04, parallel-safe: no.

## M4 Replay
**RL-M4-01** Replay graph
- Time and space in ONE plot: thick grey for no cache, thin black for their run, scrub bar, Play/Pause, drag or tap on the graph, keyboard scrub, matching tree node lights as the point is drawn, value labels as in the prototype, an aria-label per call.
- Acceptance: component tests with fixed traces; headless screenshot compared with the prototype by eye.
- mode: HITL (look), blocked-by: RL-M1-03, RL-M3-03, parallel-safe: yes.

**RL-M4-02** Step 5: replay their run
- Plays their run against no cache. Closing line is built from the real numbers: "15 calls without a cache, N with it. Space peaked at P both times" (or the honest difference if their code differs). Never claims a space win.
- Acceptance: headless: line matches the traces; a variant solution with a different call count shows its own N.
- mode: AFK, critical: yes, blocked-by: RL-M4-01, RL-M3-04, parallel-safe: no.

**RL-M4-03** Step 6: predict the space peak for fib(6)
- Question: with a cache, will space peak lower, the same, or higher than without? The correct option is worked out from their actual run at fib(6) (expected "the same", 6 and 6). Wrong options get messages (the "cache saves memory" thought gets a specific one). Reveal uses the open-calls path (thick grey) and the "open plus saved" breakdown from the prototype's fib(6) view.
- Acceptance: headless: standard solution, correct option is "the same"; breakdown numbers match the traces.
- mode: AFK, critical: yes, blocked-by: RL-M4-02, parallel-safe: no.

## M5 Claude step, proof, ship
**RL-M5-01** Feedback function
- One Netlify function, one Claude call. Input: the learner's sentence (length capped). Output: 2 short sentences at most: which of the 3 required ideas are present (repeated work; saved answers; so fewer calls), naming what's missing, never explaining it for them. Key stays server-side; per-visitor rate limit; 8-second timeout; on any failure returns the pre-written fallback built by a simple keyword check. Nothing is stored.
- Acceptance: tests with the Claude call mocked (good, partial, empty, too long, timeout, rate limited); one live smoke test run once by hand.
- mode: AFK, critical: yes, blocked-by: RL-M1-01, parallel-safe: yes.

**RL-M5-02** Step 7 screen
- Text box, submit, loading state, result, then Finish. Can be skipped (see open decision 2). Ends with a plain closing line, with the word "memoization" once.
- Acceptance: headless with the function mocked: submit, see feedback, Finish; function down: fallback shown, can still finish.
- mode: AFK, blocked-by: RL-M5-01, RL-M4-03, parallel-safe: no.

**RL-M5-03** Puzzle checks
- Tests that fail the build if: any question has not exactly one correct option; any wrong option lacks its own message; a displayed number is not computed from a run; the accepted block orders differ from the enumerated set; a hint ladder's last hint contains the answer.
- Acceptance: run in CI.
- mode: AFK, blocked-by: RL-M4-03, parallel-safe: yes.

**RL-M5-04** Headless walkthrough
- Playwright plays the whole lesson on desktop and 390px: pseudocode path and Python-blocks path, one stuck and hint-ladder run, one function-down run. Screenshots saved to files (not committed; 3 picked ones go in the README). Headless only, never Carson's screen or Chrome.
- Acceptance: all paths reach the end; screenshots exist.
- mode: AFK, blocked-by: RL-M5-02, parallel-safe: no.

**RL-M5-05** README
- Plain and human: what it teaches, how it works (the code decides, Claude only comments on the last step), what the Claude step does and doesn't do, limits (shows time saved, not space saved; first load of Pyodide takes a few seconds), how to run the tests, the live link. No mission lines, no hero framing.
- Acceptance: Carson reads it and can explain every sentence.
- mode: HITL, blocked-by: RL-M5-04, parallel-safe: yes.

**RL-M5-06** Ship
- Public repo, Netlify site, public URL with no login, API key set as a Netlify environment variable (never in the repo; check for secrets before every commit), final headless run against the deployed URL as a stranger. Target: live and checked by Thu 17 Dec 16:00 Yogyakarta, leaving the evening as slack.
- Acceptance: deployed URL passes the walkthrough on desktop and 390px.
- mode: AFK, critical: yes, blocked-by: RL-M5-04, parallel-safe: no.

CUT ORDER IF BEHIND (nothing else is cut): RL-M5-01 and RL-M5-02 first (ship without the Claude step; step 6 becomes the last), then RL-M4-03.

HITL checks for Carson: copy of questions and messages (RL-M2-03 and all wrong-answer wording), replay look (RL-M4-01), README (RL-M5-05).

## OPEN DECISIONS (defaults used unless Carson says otherwise)
1. Show "exponential / linear" or Big-O names anywhere? Default: no, counts only.
2. Step 7 can be skipped. This departs from the "no escape hatch" student-screen rule; reason: a failing API call must never trap a visitor. Default: keep the skip.
3. Pseudocode is the default view of the blocks (Brilliant starts with logic before syntax).
4. Repo name "recursion-lesson", Netlify site name chosen by Carson at deploy.

## DROPPED OR SHORTENED
- Prototype variants A and C and the 3-way switch: dropped (layout B chosen).
- Brilliant's AI-made-puzzle filtering: kept only as the puzzle-check tests (RL-M5-03); no AI generates puzzles.
- P1's "one Claude call names the mistake": here the call only comments on the final free-text answer; the code decides everything else.
- Recursion beyond fib, backtracking, and broader DP: not covered.
- The older plan for a pseudocode toggle "anytime": kept, with pseudocode as default.

## Devices
1280x800 and 390x844 (from RL-M5-04).

## Changes after the spec
CHANGE 2026-12-16: RL-M2-04 the first repeated call above the base cases is fib(2) at call 8, not fib(3). Step 2 now walks the calls in order with a one-line note each and a "Skip to fib(3)" button; the one question stays on fib(3) at call 11. (Carson)
CHANGE 2026-12-16: RL-M4-01 the prototype's "stack+cache" label reads "open + saved", to match the glossary.
CHANGE 2026-12-16: RL-M5-06 Netlify site name is compsci-recursion-lesson. (Carson)
CHANGE 2026-12-16: RL-M3-03 two more failure messages: the work was saved by something other than the cache (a loop, or an extra base case), and the cache stayed empty. fib(6) is checked like fib(5), since step 6 draws it.
CHANGE 2026-12-16: RL-M3-03 Pyodide is served from our own site, at the version in package-lock.json. If it still can't load, the learner can try again or carry on with the lesson's own run.
CHANGE 2026-12-16: RL-M5-01 Claude answers yes or no for each of the three ideas; the sentences the learner reads are pre-written and picked by code.
CHANGE 2026-12-16: RL-M3-04 after hint 3, the learner can show their own blocks in Python while they write (the toggle from RL-M3-02). They still type the code themselves.
CHANGE 2026-12-16: RL-M3-05 added. Step 3 is now free-form pseudocode instead of ordering blocks: four blocks are easy to get by trial and error. (Carson)
CHANGE 2026-12-16: RL-M3-01, RL-M3-02 the blocks and their toggle stay as the backup for step 3.
CHANGE 2026-12-16: RL-M5-01 Claude is now called in two places, step 3 and step 7. It labels what the learner wrote; code still decides what's right and writes every message.
