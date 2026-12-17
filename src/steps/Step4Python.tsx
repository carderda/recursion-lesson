// spec: RL-M3-04. Plain-English path: write the rule as Python. Python path: the blocks run as they are. Both end with a real run.
import { useEffect, useRef, useState } from 'react'
import { CodeStrip } from '../components/CodeStrip'
import { HintLadder } from '../components/HintLadder'
import { runFib } from '../engine/trace'
import { writeHints } from '../lesson/questions'
import { useHints } from '../lesson/useHints'
import { BLOCKS, toPython, type View } from '../python/blocks'
import { SKELETON, type Outcome } from '../python/judge'
import { SmallTree } from './SmallTree'
import type { StepProps } from './types'

const without = runFib(5, false)

export function Step4Python({ work, python, next }: StepProps) {
  const writing = work.view === 'plain'
  const hints = useHints(writeHints)
  const [code, setCode] = useState(work.code)
  const [running, setRunning] = useState(false)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [ruleView, setRuleView] = useState<View>('plain')
  const alive = useRef(true)
  const passed = outcome?.pass ? outcome : null

  const run = async () => {
    setRunning(true)
    setOutcome(null)
    const result = await python.run(code)
    if (!alive.current) return
    setRunning(false)
    setOutcome(result)
    if (!result.pass && result.kind !== 'not-loaded') hints.miss()
  }
  useEffect(() => {
    alive.current = true
    if (!writing) void run()
    return () => void (alive.current = false)
    // Runs once, when the step opens.
  }, [])

  /** Enter keeps the indent, and adds one after a colon. */
  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.currentTarget.readOnly) return
    const box = e.currentTarget
    const line = box.value.slice(0, box.selectionStart).split('\n').at(-1)!
    const indent = /^ */.exec(line)![0] + (line.trimEnd().endsWith(':') ? '    ' : '')
    if (!indent) return
    e.preventDefault()
    box.setRangeText('\n' + indent, box.selectionStart, box.selectionEnd, 'end')
    setCode(box.value)
  }

  const useLessonRun = () => next({ code: toPython(work.order), run: { pass: true, byLesson: true, five: runFib(5, true), six: runFib(6, true) } })

  return (
    <>
      <CodeStrip step={4} />
      <SmallTree>
        <p className="ask">{passed ? `It works: fib(5) is ${without[0]!.value}, in ${passed.five.length} calls.` : writing ? 'Now write your rule as Python.' : 'Your blocks, run as real Python.'}</p>
        <div className={writing ? 'write' : 'write alone'}>
          {writing && (
            <div>
              <ol className={`rule ${ruleView}`} aria-label="Your rule">
                {(ruleView === 'plain' && work.words ? work.words : work.order.map((b) => BLOCKS[b][ruleView])).map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ol>
              {hints.level === 3 && !passed && (
                <button type="button" className="link" onClick={() => setRuleView(ruleView === 'plain' ? 'python' : 'plain')}>
                  {work.words ? (ruleView === 'plain' ? 'Show one way in Python' : 'Show my rule') : ruleView === 'plain' ? 'Show my rule in Python' : 'Show my rule in plain English'}
                </button>
              )}
            </div>
          )}
          <div className="editor">
            <pre>
              {SKELETON.map((l, i) => (
                <span key={i} className={i === 0 && hints.lit?.cache && !passed ? 'lit' : ''}>
                  {l || ' '}
                </span>
              ))}
            </pre>
            <div className="lines">
              <pre aria-hidden="true">
                {code.split('\n').map((_, i) => (
                  <span key={i} className={outcome && !outcome.pass && outcome.line === i + 1 ? 'bad' : ''}>
                    {i + 1}
                  </span>
                ))}
              </pre>
              <textarea
                value={code}
                rows={Math.max(5, code.split('\n').length)}
                readOnly={!writing || running || !!passed}
                aria-label="Your cache lines in Python"
                placeholder="your lines go here"
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                autoComplete="off"
                wrap="off"
                onChange={(e) => setCode(e.target.value)}
                onKeyDown={onKeyDown}
              />
            </div>
          </div>
        </div>
        <div className="acts">
          {passed ? (
            <button type="button" className="go" onClick={(e) => e.detail < 2 && next({ code, run: passed })}>
              Replay your run
            </button>
          ) : (
            <button type="button" className="go" disabled={running || !code.trim()} onClick={run}>
              {running ? 'Running…' : outcome && !outcome.pass && outcome.kind === 'not-loaded' ? 'Try again' : 'Run'}
            </button>
          )}
          {outcome && !outcome.pass && outcome.kind === 'not-loaded' && (
            <button type="button" onClick={useLessonRun}>
              Carry on with the lesson’s own run
            </button>
          )}
          <div className="say beside" role="status">
            {passed && `Without the cache it took ${without.length}.`}
            {running && 'The first run can take a few seconds while Python loads.'}
            {outcome && !outcome.pass && (
              <>
                {outcome.message}
                {outcome.detail && <code>{outcome.detail}</code>}
              </>
            )}
          </div>
        </div>
        {writing && !passed && <HintLadder hints={writeHints} state={hints} />}
      </SmallTree>
      <footer className="strip">Runs in your browser. Nothing is sent anywhere.</footer>
    </>
  )
}
