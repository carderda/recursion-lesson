// spec: RL-M3-05. Write the cache rule in your own words, then see how each line was read and what it does.
// The blocks (RL-M3-01) are the way on when Claude can't be reached, or after the last hint.
import { useEffect, useRef, useState } from 'react'
import { CodeStrip } from '../components/CodeStrip'
import { HintLadder } from '../components/HintLadder'
import { runFib } from '../engine/trace'
import { ruleHints } from '../lesson/questions'
import { useHints } from '../lesson/useHints'
import type { BlockId } from '../python/blocks'
import { readRule } from '../rule/client'
import { judgeRule, linesOf, MAX_LINES, MAX_RULE, readingOf, type ReadLine, type Verdict } from '../rule/rule'
import { SmallTree } from './SmallTree'
import { Step3Blocks } from './Step3Blocks'
import type { StepProps } from './types'

const without = runFib(5, false).length
/** Every rule that works comes down to these, so step 4 can show them as Python after the last hint. */
const ORDER: BlockId[] = ['check', 'work', 'save', 'return']

const written = (lines: ReadLine[]) => lines.map((l) => l.text).join('\n')
const isUnclear = (l: ReadLine) => l.steps.some((s) => s.do === 'unclear')

export function Step3Rule(props: StepProps) {
  const hints = useHints(ruleHints)
  const [text, setText] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [read, setRead] = useState<{ lines: ReadLine[]; verdict: Verdict } | null>(null)
  const [down, setDown] = useState(false)
  const [blocks, setBlocks] = useState(false)
  const said = useRef<HTMLDivElement>(null)
  const tooLong = linesOf(text).length > MAX_LINES
  const passed = read?.verdict.pass ? read.verdict : null
  const reading = read && !passed ? read.lines.filter((l) => l.steps.some((s) => s.do !== 'nothing')) : []
  // On a phone the message can land below the screen.
  useEffect(() => {
    if (read || down) said.current?.scrollIntoView({ block: 'nearest' })
  }, [read, down])

  if (blocks) return <Step3Blocks {...props} />

  const run = async () => {
    if (waiting) return
    setWaiting(true)
    setDown(false)
    const lines = await readRule(text)
    setWaiting(false)
    if (!lines) return setDown(true)
    const verdict = judgeRule(lines)
    const same = read && written(read.lines) === written(lines)
    setRead({ lines, verdict })
    if (!verdict.pass && !same && !lines.some(isUnclear)) hints.miss()
  }

  return (
    <>
      <CodeStrip step={3} />
      <SmallTree lit={passed ? undefined : hints.lit?.calls}>
        <label className="ask" htmlFor="rule">
          {passed ? `Your rule works: ${passed.count} calls instead of ${without}.` : 'Write a rule so fib never works out the same answer twice.'}
        </label>
        <div className={reading.length ? 'own read' : 'own'}>
          <textarea
            id="rule"
            className="words"
            rows={6}
            maxLength={MAX_RULE}
            value={text}
            readOnly={waiting || !!passed}
            placeholder="In your own words, one step per line"
            onChange={(e) => setText(e.target.value)}
          />
          {reading.length > 0 && (
            <div className="reading">
              <p className="quiet">How Claude read it</p>
              <ol>
                {reading.map((l, i) => (
                  <li key={i} className={isUnclear(l) ? 'unclear' : ''}>
                    <q>{l.text.trim()}</q>
                    <span>{readingOf(l)}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
        <div className="acts">
          {passed ? (
            <button type="button" className="go" onClick={(e) => e.detail < 2 && props.next({ order: ORDER, words: read!.lines.map((l) => l.text.trim()), view: 'plain', code: '', run: null })}>
              Write it in Python
            </button>
          ) : (
            <button type="button" className="go" aria-disabled={waiting} disabled={tooLong || !text.trim()} onClick={run}>
              {waiting ? 'Reading…' : 'Run my rule'}
            </button>
          )}
          {!passed && (down || hints.level === 3) && (
            <button type="button" onClick={(e) => e.detail < 2 && setBlocks(true)}>
              Use blocks instead
            </button>
          )}
          <div ref={said} className="say beside" role="status">
            {tooLong ? `${MAX_LINES} lines at most.` : down ? 'Claude can’t read it right now. Try again, or use blocks.' : read && !read.verdict.pass && !waiting && text.trim() ? read.verdict.message : ''}
          </div>
        </div>
        {!passed && <HintLadder hints={ruleHints} state={hints} />}
      </SmallTree>
      <footer className="strip">fib(0) and fib(1) are already handled.</footer>
    </>
  )
}
