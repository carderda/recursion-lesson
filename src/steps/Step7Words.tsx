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
              <p className="ask">Saving answers so you never work them out twice is called memoization.</p>
              <p className="say">
                You found the repeats, built the rule, and took fib(5) from {without.length} calls to {mine.length}. That’s the end of the lesson.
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
                In your own words: why does the cache save work?
              </label>
              <textarea id="words" className="words" rows={3} maxLength={MAX_LENGTH} value={text} disabled={waiting} placeholder="A sentence or two is enough." onChange={(e) => setText(e.target.value)} />
              <div className="feedback" role="status">
                {!waiting && !feedback && <p className="quiet">Claude, an AI, reads your sentence to see which ideas are in it. This site doesn’t keep it.</p>}
                {waiting && <p className="say">Reading your answer…</p>}
                {!waiting && feedback && (
                  <>
                    <p className="say">{feedback.message}</p>
                    <p className="quiet">{feedback.by === 'claude' ? 'Claude read your sentence.' : 'Checked by looking for key words.'}</p>
                  </>
                )}
              </div>
              <div className="acts">
                <button type="button" className={feedback ? '' : 'go'} disabled={waiting || !text.trim()} onClick={(e) => e.detail < 2 && submit()}>
                  {feedback ? 'Check again' : 'Check my answer'}
                </button>
                <button type="button" className={feedback ? 'go' : ''} onClick={() => setFinished(true)}>
                  {feedback ? 'Finish' : 'Finish without it'}
                </button>
              </div>
            </>
          ),
        }}
      />
      <footer className="strip">
        Solid: the {mine.length} calls your version makes. Faint: the {without.length - mine.length} it skips.
      </footer>
    </>
  )
}
