// spec: RL-M2-04. Walk through the calls in order, with a way to skip ahead, then spot that fib(3) has run before.
import { useState } from 'react'
import { Ask } from '../components/Ask'
import { CallTree } from '../components/CallTree'
import { CodeStrip } from '../components/CodeStrip'
import { runFib, type Call } from '../engine/trace'
import { seenQuestion } from '../lesson/questions'
import { useHints } from '../lesson/useHints'
import type { StepProps } from './types'

const calls = runFib(5, false)
const question = seenQuestion()
const { repeat, first } = question

/** One line about what this call does. */
const about = (c: Call) =>
  c.n < 2 ? `fib(${c.n}) is ${c.value}. It makes no more calls.` : `fib(${c.n}) = fib(${c.n - 1}) + fib(${c.n - 2}), so it makes two more calls. ${c.n > 2 ? `fib(${c.n - 1}) goes first.` : 'Both are quick.'}`

export function Step2Seen({ next }: StepProps) {
  const hints = useHints(question.hints)
  const [at, setAt] = useState(1)
  const [seen, setSeen] = useState(false)
  const now = calls[at - 1]!
  const asking = at === repeat.time
  return (
    <>
      <CodeStrip step={2} />
      <CallTree
        calls={calls}
        look={(c) => ({
          tone: c.time <= at ? 'ink' : 'faint',
          halo: c === now,
          badge: asking && !seen && c === now,
          lit: asking && !seen && hints.lit?.calls?.includes(c.path),
          label: seen && (c.path === first.path || c.path === repeat.path) ? `call ${c.time}` : undefined,
        })}
        card={{
          under: 'R',
          row: 3,
          pinned: asking,
          body: seen ? (
            <>
              <p className="ask">Yes, fib(3) already ran.</p>
              <p className="say">{question.after}</p>
              <p className="say">What if we kept each answer? A place to keep them is called a cache.</p>
              <div className="acts">
                <button type="button" className="go" onClick={() => next()}>
                  Build the cache rule
                </button>
              </div>
            </>
          ) : asking ? (
            <>
              <p className="tag">
                <i>?</i>fib(3), call {at}
              </p>
              <Ask question={question} hints={hints} onCorrect={() => setSeen(true)} />
            </>
          ) : (
            <>
              <p className="tag">
                fib({now.n}), call {at}
              </p>
              <p className="say tall" role="status">
                {about(now)}
              </p>
              <div className="acts">
                <button type="button" className="go" onClick={() => setAt(at + 1)}>
                  Next call
                </button>
                <button type="button" onClick={() => setAt(repeat.time)}>
                  Skip to fib(3)
                </button>
              </div>
            </>
          ),
        }}
      />
      <footer className="strip">
        Calls so far: <b data-testid="count">{at}</b> of {calls.length}
      </footer>
    </>
  )
}
