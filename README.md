# Why does fib repeat itself?

A short interactive lesson about recursion. `fib(5)` makes 15 calls, and many of them work out something that was already worked out. You find the repeats, build a rule that saves each answer, run it as real Python, and watch the two runs side by side.

**Try it:** https://compsci-recursion-lesson.netlify.app (5 to 10 minutes, no login, works on a phone)

It's for someone who can already write loops and ifs in Python.

| Find a repeated call | Build the rule | Compare the runs |
|---|---|---|
| ![The call tree for fib(5), with the two fib(3) calls labelled](docs/repeat.png) | ![Four blocks to put in order](docs/blocks.png) | ![Time and space for both runs on one graph](docs/replay.png) |

## How it works

- **The tree and the numbers** come from running `fib` and recording every call. None of the counts on screen are typed in.
- **The blocks** are checked by reading them top to bottom, the way Python would. A test runs all 24 orders as real Python and confirms that only one works.
- **Your Python** runs in your browser, using [Pyodide](https://pyodide.org). It runs apart from the page and is stopped after 2 seconds, so an endless loop can't freeze anything.
- **The hints** are written in advance: first a question, then something lights up, then a smaller example. They never give the answer.

## What Claude does

Only the last step uses AI. You explain in your own words why the cache saves work, and Claude says which of three ideas are in your sentence: repeated work, saved answers, fewer calls. The reply you read is pre-written and picked from that.

Claude doesn't mark anything else, write questions, or write hints. If it can't be reached in 8 seconds, a simple word check answers instead, and you can always finish without it. The site doesn't store your sentence.

## Limits

- It shows that a cache saves time (fewer calls). It doesn't claim to save space: for `fib(5)` and `fib(6)` the peak is the same with and without one.
- "Space" here means open calls plus saved answers, not bytes.
- Python is about 13 MB before compression. It loads in the background from the first screen, but on a slow connection the first run can take a few seconds.
- It covers `fib` only.

## Run it yourself

```bash
npm install
npm run dev      # the lesson, without the Claude step (the word check answers)
npm test         # unit tests
npm run build && npx playwright install chromium && npm run e2e   # plays the whole lesson, desktop and phone
```

The Claude step needs `ANTHROPIC_API_KEY` set in Netlify. It is one function, [netlify/functions/feedback.ts](netlify/functions/feedback.ts).

[SPEC.md](SPEC.md) is what was planned, and [CONTEXT.md](CONTEXT.md) is the list of words the lesson uses.
