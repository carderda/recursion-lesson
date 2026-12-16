// spec: RL-M2-03. Predict how many calls fib(5) makes, then open the tree and count them.
import { useState } from 'react'
import { Ask } from '../components/Ask'
import { CallTree } from '../components/CallTree'
import { CodeStrip } from '../components/CodeStrip'
import { runFib } from '../engine/trace'
import { countQuestion } from '../lesson/questions'
import { useHints } from '../lesson/useHints'
import type { StepProps } from './types'

const calls = runFib(5, false)
const question = countQuestion()

export function Step1Count({ next }: StepProps) {
  const hints = useHints(question.hints)
  const [predicted, setPredicted] = useState(false)
  const [opened, setOpened] = useState<string[]>([])
  const visible = calls.filter((c) => !c.path || opened.includes(c.path.slice(0, -1)))
  const all = visible.length === calls.length
  return (
    <>
      <CodeStrip step={1} lit={predicted ? undefined : hints.lit?.code} />
      <CallTree
        calls={calls}
        look={(c) => ({ hidden: !visible.includes(c), tone: 'ink', badge: !predicted && !c.path })}
        canOpen={(c) => predicted && c.n > 1 && !opened.includes(c.path)}
        onOpen={(path) => setOpened((o) => [...o, path])}
        card={{
          under: predicted ? 'R' : '',
          row: predicted ? 3 : 0,
          pinned: !predicted,
          body: !predicted ? (
            <Ask question={question} hints={hints} onCorrect={() => setPredicted(true)} />
          ) : all ? (
            <>
              <p className="ask">{calls.length} calls, to find that fib(5) is {calls[0]!.value}.</p>
              <p className="say">Some of them look alike. Let’s watch them run.</p>
              <div className="acts">
                <button type="button" className="go" onClick={() => next()}>
                  Watch them run
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="ask">Yes, {question.correct}. Let’s count them.</p>
              <p className="say">Open every call marked + to see the calls it makes.</p>
            </>
          ),
        }}
      />
      <footer className="strip" role="status">
        {predicted ? (
          <>
            Calls so far: <b data-testid="count">{visible.length}</b>
          </>
        ) : (
          'A call is one run of the function.'
        )}
      </footer>
    </>
  )
}
