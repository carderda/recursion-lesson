// spec: RL-M2-02
import type { Hints } from '../lesson/questions'
import type { HintState } from '../lesson/useHints'

export function HintLadder({ hints, state }: { hints: Hints; state: HintState }) {
  const { level } = state
  return (
    <div className="hints">
      <div role="status">
        {level > 0 && (
          <div className="hint">
            <b>Hint {level} of 3</b>
            <p>{level === 1 ? hints.ask : level === 2 ? hints.light.text : hints.example}</p>
            {level === 3 && hints.exampleCode && <pre>{hints.exampleCode}</pre>}
          </div>
        )}
      </div>
      {level < 3 && (
        <button type="button" className="link" onClick={state.next}>
          {level === 0 ? 'Stuck?' : 'Next hint'}
        </button>
      )}
    </div>
  )
}
