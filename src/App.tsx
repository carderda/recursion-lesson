// spec: RL-M2-01. Holds the current step and what the learner has made. Nothing is saved between visits.
import { useEffect, useRef, useState } from 'react'
import { STEPS, stepFromHash } from './lesson/steps'
import { toPython, type BlockId } from './python/blocks'
import { PythonRunner } from './python/runner'
import { Step1Count } from './steps/Step1Count'
import { Step2Seen } from './steps/Step2Seen'
import { Step3Blocks } from './steps/Step3Blocks'
import { Step4Python } from './steps/Step4Python'
import { Step5Replay } from './steps/Step5Replay'
import { Step6Space } from './steps/Step6Space'
import { Step7Words } from './steps/Step7Words'
import type { Work } from './steps/types'

const SCREENS = [Step1Count, Step2Seen, Step3Blocks, Step4Python, Step5Replay, Step6Space, Step7Words]
const ORDER: BlockId[] = ['check', 'work', 'save', 'return']
/** What a learner would have by now, for tests that jump straight to a step. */
const jumped = (): Work => ({ order: ORDER, view: 'plain', code: stepFromHash(location.hash) > 4 ? toPython(ORDER) : '', run: null })

export function App({ makePython = () => new PythonRunner() }: { makePython?: () => PythonRunner }) {
  const [python] = useState(makePython) // starts loading on the first screen
  const [step, setStep] = useState(() => stepFromHash(location.hash))
  const [work, setWork] = useState(jumped)

  useEffect(() => {
    const onHash = () => {
      setWork(jumped())
      setStep(stepFromHash(location.hash))
    }
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])

  // Only happens after a jump: steps 5 to 7 need a run to draw.
  const needsRun = step > 4 && !work.run
  useEffect(() => {
    if (!needsRun) return
    void python.run(work.code).then((r) => r.pass && setWork((w) => ({ ...w, run: r })))
  }, [needsRun, python, work.code])
  // A new step starts at the top, and screen readers and the Tab key start there too.
  const main = useRef<HTMLElement>(null)
  useEffect(() => {
    scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [step, needsRun])

  if (needsRun) return <main className="wait">Getting Python ready…</main>
  const Screen = SCREENS[step - 1]!
  const next = (made: Partial<Work> = {}) => {
    setWork((w) => ({ ...w, ...made }))
    setStep((s) => Math.min(STEPS, s + 1))
  }
  return (
    <main key={step} ref={main} tabIndex={-1} data-step={step}>
      <h1 className="sr">Why does fib repeat itself?</h1>
      <Screen work={work} python={python} next={next} />
    </main>
  )
}
