import type { BlockId, View } from '../python/blocks'
import type { Passed } from '../python/judge'
import type { PythonRunner } from '../python/runner'

/** What the learner has made so far. Lives only as long as the page. */
export interface Work {
  order: BlockId[]
  /** Which form of the blocks they finished with. Plain English means they write the Python themselves. */
  view: View
  code: string
  run: Passed | null
}

export interface StepProps {
  work: Work
  python: PythonRunner
  next: (made?: Partial<Work>) => void
}
