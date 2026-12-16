// spec: RL-M3-03. The page's side of the Python worker.
import { buildSource, judge, NOT_LOADED, TIMED_OUT, type Outcome, type PythonReport } from './judge'
import type { FromWorker } from './worker'

export const LIMIT = 2000
/** How long someone who pressed Run waits for Python to load before they're offered another way on. */
export const LOAD_LIMIT = 30_000

type WorkerLike = Pick<Worker, 'postMessage' | 'terminate'> & { onmessage: ((e: MessageEvent<FromWorker>) => void) | null; onerror: ((e: ErrorEvent) => void) | null }

export class PythonRunner {
  private worker!: WorkerLike
  private loaded!: Promise<boolean>
  private answer: ((m: FromWorker | null) => void) | null = null
  private id = 0

  constructor(private make: () => WorkerLike = () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })) {
    this.start()
  }

  private start() {
    this.worker = this.make()
    this.loaded = new Promise((resolve) => {
      this.worker.onmessage = ({ data }) => {
        if (data.type === 'ready') resolve(true)
        else if (data.type === 'not-loaded') resolve(false)
        else if (data.id === this.id) this.answer?.(data)
      }
      this.worker.onerror = () => {
        resolve(false)
        this.answer?.(null)
      }
    })
  }

  /** Stops whatever is running and gets a fresh Python ready in the background. */
  private restart() {
    this.worker.terminate()
    this.start()
  }

  async run(lines: string): Promise<Outcome> {
    let slow: ReturnType<typeof setTimeout> | undefined
    const ready = await Promise.race([this.loaded, new Promise<false>((r) => (slow = setTimeout(() => r(false), LOAD_LIMIT)))])
    clearTimeout(slow)
    if (!ready) {
      this.restart() // so "Try again" really does try again
      return NOT_LOADED
    }
    const id = ++this.id
    let timer: ReturnType<typeof setTimeout> | undefined
    const reply = await new Promise<FromWorker | null | 'late'>((resolve) => {
      this.answer = resolve
      timer = setTimeout(() => resolve('late'), LIMIT)
      this.worker.postMessage({ id, source: buildSource(lines) })
    })
    clearTimeout(timer)
    this.answer = null
    if (reply && reply !== 'late' && reply.type === 'report') return judge(JSON.parse(reply.json) as PythonReport)
    this.restart()
    if (reply === 'late') return TIMED_OUT
    return { pass: false, kind: 'error', message: 'Python stopped partway through. Check that each call to fib uses a smaller number.' }
  }
}
