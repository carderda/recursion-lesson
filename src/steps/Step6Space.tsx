// spec: RL-M4-03. Predict the space peak for fib(6), then see what it's made of.
import { useState } from 'react'
import { Ask } from '../components/Ask'
import { CallTree } from '../components/CallTree'
import { CodeStrip } from '../components/CodeStrip'
import { ReplayGraph } from '../components/ReplayGraph'
import { useReplay } from '../components/useReplay'
import { peakSpace, runFib, type Call } from '../engine/trace'
import { spaceQuestion } from '../lesson/questions'
import { useHints } from '../lesson/useHints'
import type { StepProps } from './types'

const without = runFib(6, false)
const peak = (calls: Call[]) => calls.find((c) => c.space === peakSpace(calls))!.time

export function Step6Space({ work, next }: StepProps) {
  const mine = work.run!.six
  const [question] = useState(() => spaceQuestion(mine))
  const hints = useHints(question.hints)
  const [known, setKnown] = useState(false)
  // Opens where the higher peak is, so the number in the message is on screen.
  const replay = useReplay(without.length, peak(peakSpace(mine) > peakSpace(without) ? mine : without))
  const chain = hints.lit?.calls ?? []
  const mineAt = new Map(mine.map((c) => [c.path, c.time]))
  const a = without[replay.at - 1]!
  const b = mine[replay.at - 1]
  const [p, q] = [peakSpace(without), peakSpace(mine)]

  if (!known)
    return (
      <>
        <CodeStrip step={6} mine={work.code || undefined} />
        <CallTree
          calls={without}
          look={(c) => ({ hidden: !!c.path && !chain.includes(c.path), tone: 'ink', badge: !c.path, lit: chain.includes(c.path) })}
          card={{ under: chain.length ? 'RR' : '', row: 0, pinned: !chain.length, body: <Ask question={question} hints={hints} onCorrect={() => setKnown(true)} /> }}
        />
        <footer className="strip">Space is open calls plus saved answers.</footer>
      </>
    )

  const names = Array.from({ length: a.open }, (_, i) => `fib(${without.find((c) => c.path === a.path.slice(0, i))!.n})`).join(' → ')
  return (
    <>
      <CodeStrip step={6} mine={work.code || undefined} />
      <CallTree
        calls={without}
        look={(c) => {
          const kept = (mineAt.get(c.path) ?? Infinity) <= replay.at
          const open = a.path.startsWith(c.path)
          return { tone: kept ? 'ink' : c.time <= replay.at ? 'grey' : 'faint', open, halo: c === a, fill: mineAt.get(c.path) === replay.at }
        }}
      />
      <ReplayGraph
        without={without}
        mine={mine}
        replay={replay}
        unit={8}
        note={
          <>
            <p role="status">{p === q ? `The same: space peaks at ${p} both times. The cache saves time here, not space.` : `Space peaks at ${p} without a cache, and ${q} with yours.`}</p>
            <button type="button" className="go" onClick={() => next()}>
              Last step
            </button>
          </>
        }
      >
        <div className="why">
          <p>
            <b>Without cache: space {a.space}</b> {a.open} open: {names}
          </p>
          <p>
            <b>With cache: {b ? `space ${b.space}` : `done at call ${mine.length}`}</b> {b ? `${b.open} open + ${b.saved} saved` : `${without.length - mine.length} calls never had to run`}
          </p>
        </div>
      </ReplayGraph>
    </>
  )
}
