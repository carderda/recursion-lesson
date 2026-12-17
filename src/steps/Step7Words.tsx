// spec: RL-M5-02. In your own words. This is the only step that uses Claude, and it can always be finished without it.
import { useState } from 'react'
import { CallTree } from '../components/CallTree'
import { CodeStrip } from '../components/CodeStrip'
import { runFib } from '../engine/trace'
import { MAX_LENGTH, type Feedback } from '../feedback/ideas'
import { askForFeedback } from '../feedback/client'
import type { StepProps } from './types'

const without = runFib(5, false)

export function Step7Words({ work }: StepProps) {
  const mine = work.run!.five
  const [text, setText] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [finished, setFinished] = useState(false)
  const paths = new Set(mine.map((c) => c.path))

  const submit = async () => {
    setWaiting(true)
    setFeedback(await askForFeedback(text))
    setWaiting(false)
  }

  return (
    <>
      <CodeStrip step={7} mine={work.code || undefined} />
      <CallTree
        compact
        calls={without}
        look={(c) => ({ tone: paths.has(c.path) ? 'ink' : 'faint' })}
        card={{
          under: '',
          row: 0,
          pinned: false,
          body: finished ? (
            <>
              <p className="ask">This is called memoization.</p>
              <p className="say">
                You took fib(5) from {without.length} calls to {mine.length}.
              </p>
              <div className="acts">
                <button type="button" onClick={() => location.assign(location.pathname)}>
                  Start again
                </button>
              </div>
            </>
          ) : (
            <>
              <label className="ask" htmlFor="words">
                Why does the cache save work?
              </label>
              <textarea id="words" className="words" rows={3} maxLength={MAX_LENGTH} value={text} disabled={waiting} placeholder="In your own words" onChange={(e) => setText(e.target.value)} />
              <div className="feedback" role="status">
                {waiting && <p className="say">Reading…</p>}
                {!waiting && feedback && (
                  <p className="say">{feedback.message}</p>
                )}
              </div>
              <div className="acts">
                <button type="button" className={feedback ? '' : 'go'} disabled={waiting || !text.trim()} onClick={(e) => e.detail < 2 && submit()}>
                  {feedback ? 'Check again' : 'Check'}
                </button>
                <button type="button" className={feedback ? 'go' : ''} onClick={() => setFinished(true)}>
                  {feedback ? 'Finish' : 'Skip'}
                </button>
              </div>
            </>
          ),
        }}
      />
      <footer className="strip">
        Faint: the {without.length - mine.length} calls your cache skips.
      </footer>
    </>
  )
}
