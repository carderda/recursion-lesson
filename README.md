# Why does fib repeat itself?

A short interactive lesson about recursion. `fib(5)` makes 15 calls, and many of them work out something that was already worked out. You find the repeats, write a rule in your own words that saves each answer, turn it into real Python, and watch the two runs side by side.

**Try it:** https://compsci-recursion-lesson.netlify.app (5 to 10 minutes, no login, works on a phone)

It's for someone who can already write loops and ifs in Python.

| Find a repeated call | Write the rule your way | Compare the runs |
|---|---|---|
| ![The call tree for fib(5), with the two fib(3) calls labelled](docs/repeat.png) | ![A rule written in plain words, with how each line was read and what went wrong](docs/rule.png) | ![Time and space for both runs on one graph](docs/replay.png) |

## How it works

- **The tree and the numbers** come from running `fib` and recording every call. None of the counts on screen are typed in.
- **Your rule** can be written in any words. Claude says what each line does, and then code runs those steps in the order you wrote them, mistakes included. Tests run thousands of rules here and in real Python, `if` and `else` included, and check that both do the same.
- **The blocks** are a backup for when Claude can't be reached or you're still stuck after the last hint. You put four steps in order instead.
- **Your Python** runs in your browser, using [Pyodide](https://pyodide.org). It runs apart from the page and is stopped after 2 seconds, so an endless loop can't freeze anything.
- **The hints** are written in advance: first a question, then something lights up, then a smaller example. They never give the answer.

## What Claude does

Claude reads what you write in two places. It never decides whether you're right.

- **Step 3, your rule:** Claude says what each line does and when, such as "if it's in the cache: gives the answer back" or "not clear yet". It's told to keep mistakes and never add a step. You see how each line was read, and can reword it.
- **Step 7, in your own words:** Claude says which of three ideas are in your sentence: repeated work, saved answers, fewer calls.

Every message you read is pre-written and picked by code. Claude doesn't write questions, hints or feedback. If it can't be reached in 8 seconds, step 3 offers the blocks and step 7 uses a simple word check. The site doesn't store what you write.

Claude can still misread a line. `node scripts/try-rules.mjs <site url>` tries a set of sample rules, most of them wrong on purpose, and reports any wrong rule that gets through.

## Limits

- It shows that a cache saves time (fewer calls). It doesn't claim to save space: for `fib(5)` and `fib(6)` the peak is the same with and without one.
- "Space" here means open calls plus saved answers, not bytes.
- Python is about 13 MB before compression. It loads in the background from the first screen, but on a slow connection the first run can take a few seconds.
- It covers `fib` only.

## Run it yourself

```bash
npm install
npm run dev      # the lesson, without Claude (you get the blocks and the word check)
npm test         # unit tests
npm run build && npx playwright install chromium && npm run e2e   # plays the whole lesson, desktop and phone
```

Claude needs `ANTHROPIC_API_KEY` set in Netlify. There are two small functions: [rule.ts](netlify/functions/rule.ts) for step 3 and [feedback.ts](netlify/functions/feedback.ts) for step 7.

[SPEC.md](SPEC.md) is what was planned, and [CONTEXT.md](CONTEXT.md) is the list of words the lesson uses.
