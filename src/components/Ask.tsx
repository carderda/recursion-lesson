// spec: RL-M2-02, RL-M2-03. One question: options, a message for each wrong one, and the hint ladder.
import { useState } from 'react'
import type { Question } from '../lesson/questions'
import type { HintState } from '../lesson/useHints'
import { HintLadder } from './HintLadder'

export function Ask({ question, hints, onCorrect }: { question: Question; hints: HintState; onCorrect: () => void }) {
  const [tried, setTried] = useState<string[]>([])
  const last = question.options.find((o) => o.id === tried.at(-1))
  const pick = (id: string) => {
    if (id === question.correct) return onCorrect()
    setTried((t) => [...t.filter((x) => x !== id), id])
    hints.miss()
  }
  return (
    <>
      <p className="ask">{question.prompt}</p>
      <div className="acts">
        {question.options.map((o) => (
          <button key={o.id} type="button" className={tried.includes(o.id) ? 'tried' : ''} onClick={(e) => e.detail < 2 && pick(o.id)}>
            {o.label}
          </button>
        ))}
      </div>
      <p className="say" role="status">
        {last?.message}
      </p>
      <HintLadder hints={question.hints} state={hints} />
    </>
  )
}
