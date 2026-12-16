// spec: RL-M4-02. The learner's run against no cache. The closing line is built from the two runs.
import { useState } from 'react'
import { CallTree } from '../components/CallTree'
import { CodeStrip } from '../components/CodeStrip'
import { ReplayGraph } from '../components/ReplayGraph'
import { useReplay } from '../components/useReplay'
import { peakSpace, runFib, type Call } from '../engine/trace'
import type { StepProps } from './types'

const without = runFib(5, false)

export function closingLine(without: Call[], mine: Call[]) {
  const [a, b] = [peakSpace(without), peakSpace(mine)]
  return {
    time: `${without.length} calls without a cache, ${mine.length} with it.`,
    space: a === b ? `Space peaked at ${a} both times.` : `Space peaked at ${a} without it, and ${b} with it.`,
  }
}

export function Step5Replay({ work, next }: StepProps) {
  const mine = work.run!.five
  const replay = useReplay(without.length)
  const [ended, setEnded] = useState(false)
  if (replay.done && !ended) setEnded(true)
  const mineAt = new Map(mine.map((c) => [c.path, c.time]))
  const line = closingLine(without, mine)
  return (
    <>
      <CodeStrip step={5} mine={work.code || undefined} />
      <CallTree
        calls={without}
        look={(c) => {
          const kept = (mineAt.get(c.path) ?? Infinity) <= replay.at
          return { tone: kept ? 'ink' : c.time <= replay.at ? 'grey' : 'faint', halo: c.time === replay.at, fill: mineAt.get(c.path) === replay.at }
        }}
        card={{
          under: 'R',
          row: 3,
          pinned: false,
          body: ended ? (
            <>
              <p className="ask">{line.time}</p>
              <p className="say">{line.space}</p>
              <div className="acts">
                <button type="button" className="go" onClick={() => next()}>
                  Try fib(6)
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="ask">{work.run!.byLesson ? 'The lesson’s run' : 'Your run'}, next to no cache.</p>
              <p className="say">Time is the number of calls so far. Space is open calls (started, not finished) plus saved answers.</p>
              {!replay.playing && (
                <div className="acts">
                  <button type="button" className="go" onClick={replay.toggle}>
                    Play both runs
                  </button>
                </div>
              )}
            </>
          ),
        }}
      />
      <ReplayGraph without={without} mine={mine} replay={replay} unit={11} />
    </>
  )
}
