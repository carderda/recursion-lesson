// spec: RL-M3-01, RL-M3-02
import { useEffect, useRef, useState } from 'react'
import { Blocks, EMPTY, type Slots } from '../components/Blocks'
import { CodeStrip } from '../components/CodeStrip'
import { HintLadder } from '../components/HintLadder'
import { orderHints } from '../lesson/questions'
import { useHints } from '../lesson/useHints'
import { checkOrder, ORDER_MESSAGES, toPython, type BlockId, type View } from '../python/blocks'
import { SmallTree } from './SmallTree'
import type { StepProps } from './types'

export function Step3Blocks({ next }: StepProps) {
  const hints = useHints(orderHints)
  const [slots, setSlots] = useState<Slots>(EMPTY)
  const [view, setView] = useState<View>('plain')
  const [message, setMessage] = useState('')
  const [done, setDone] = useState(false)
  const full = slots.every(Boolean)
  const said = useRef<HTMLParagraphElement>(null)
  // On a phone the message can land below the screen.
  useEffect(() => {
    if (message) said.current?.scrollIntoView({ block: 'nearest' })
  }, [message])

  const check = () => {
    const problem = checkOrder(slots as BlockId[])
    if (!problem) return setDone(true)
    setMessage(ORDER_MESSAGES[problem])
    hints.miss()
  }
  const finish = () => {
    const order = slots as BlockId[]
    next({ order, words: undefined, view, code: view === 'python' ? toPython(order) : '', run: null })
  }

  return (
    <>
      <CodeStrip step={3} />
      <SmallTree>
        <div className="head">
          <p className="ask">{done ? 'That’s the cache rule.' : 'Put these in order, so fib never works out the same answer twice.'}</p>
          <div className="toggle" role="group" aria-label="Show the blocks as">
            {(['plain', 'python'] as const).map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>
                {v === 'plain' ? 'Plain English' : 'Python'}
              </button>
            ))}
          </div>
        </div>
        <Blocks
          slots={slots}
          view={view}
          litSlot={done ? undefined : hints.lit?.slot}
          locked={done}
          onChange={(s) => {
            setSlots(s)
            setMessage('')
          }}
        />
        {done ? (
          <div className="acts">
            <button type="button" className="go" onClick={(e) => e.detail < 2 && finish()}>
              {view === 'python' ? 'Run it' : 'Write it in Python'}
            </button>
          </div>
        ) : (
          <>
            <div className="acts">
              <button type="button" className="go" disabled={!full} onClick={check}>
                Check the order
              </button>
              <p ref={said} className="say beside" role="status">
                {message || (full ? '' : 'Drag a block into a slot, or tap the block and then the slot.')}
              </p>
            </div>
            <HintLadder hints={orderHints} state={hints} />
          </>
        )}
      </SmallTree>
      <footer className="strip">fib(0) and fib(1) are still answered first, before your rule.</footer>
    </>
  )
}
