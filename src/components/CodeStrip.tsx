import { STEPS } from '../lesson/steps'

const FIB = ['def fib(n):', '    if n < 2: return n', '    return fib(n-1) + fib(n-2)']

/** The code, always in view, with the step count beside it. */
export function CodeStrip({ step, lit, mine }: { step: number; lit?: number; mine?: string }) {
  return (
    <header className="code">
      <pre aria-label="The fib function">
        {FIB.map((line, i) => (
          <span key={i} className={`${i ? 'in' : ''}${lit === i ? ' lit' : ''}`}>
            {line}
          </span>
        ))}
      </pre>
      {mine && (
        <details>
          <summary>Your cache version</summary>
          <pre>{mine}</pre>
        </details>
      )}
      <p className="count">
        Step {step} of {STEPS}
      </p>
    </header>
  )
}
