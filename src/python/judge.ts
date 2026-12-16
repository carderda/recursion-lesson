// spec: RL-M3-03. Decides whether the learner's run passed, and picks the message. Plain rules, no AI.
import { fromPython, runFib, type Call, type PythonRow } from '../engine/trace'

export const SKELETON = ['cache = {}', '', 'def fib(n):', '    if n < 2: return n']

/** Takes the learner's lines, lines them up, and puts them inside the fixed skeleton. */
export function buildSource(lines: string): string {
  const rows = lines.replace(/\t/g, '    ').split('\n').map((l) => l.trimEnd())
  const indents = rows.filter((l) => l.trim() && !l.trim().startsWith('#')).map((l) => l.length - l.trimStart().length)
  const extra = indents.length ? Math.min(...indents) : 0
  const body = rows.map((l) => (l.trim() ? '    ' + l.slice(Math.min(extra, l.length - l.trimStart().length)) : ''))
  return [...SKELETON, ...body].join('\n') + '\n'
}

interface PythonRun {
  n: number
  value: number | null
  shown: string
  count: number
  /** The learner's lines made a new cache instead of using the one above fib. */
  remade: boolean
  calls: PythonRow[]
}
export type PythonReport = { ok: true; runs: [PythonRun, PythonRun] } | { ok: false; type: string; message: string; line: number | null }

export interface Passed {
  pass: true
  five: Call[]
  six: Call[]
  /** True when Python couldn't load and the lesson's own run stands in for the learner's. */
  byLesson?: boolean
}
export interface Failed {
  pass: false
  kind: 'wrong' | 'too-many' | 'shortcut' | 'cache-empty' | 'error' | 'timeout' | 'not-loaded'
  message: string
  /** Python's own words, shown small under the message. */
  detail?: string
  line?: number
}
export type Outcome = Passed | Failed

export const TIMED_OUT: Failed = {
  pass: false,
  kind: 'timeout',
  message: 'This was still running after 2 seconds, so it was stopped. Something may be repeating without an end.',
}
export const NOT_LOADED: Failed = { pass: false, kind: 'not-loaded', message: 'Python didn’t load. The connection may have dropped.' }

export function judge(report: PythonReport): Outcome {
  if (!report.ok) return explainError(report)
  const [five, six] = report.runs
  for (const run of [five, six]) {
    const right = runFib(run.n, false)[0]!.value
    if (run.value === right) continue
    const message =
      run.shown === 'None'
        ? `fib(${run.n}) gave nothing back. Check that the last line returns the answer.`
        : `fib(${run.n}) gave ${run.shown}, and it should be ${right}. Check what gets saved and what gets returned.`
    return { pass: false, kind: 'wrong', message }
  }
  for (const run of [five, six]) {
    const problem = cacheProblem(run)
    if (problem) return { pass: false, ...problem }
  }
  return { pass: true, five: fromPython(five.calls), six: fromPython(six.calls) }
}

/** The answer is right. Was it the cache that saved the work? */
function cacheProblem({ n, count, calls, remade }: PythonRun): Pick<Failed, 'kind' | 'message'> | null {
  const without = runFib(n, false).length
  const best = runFib(n, true).length
  const filled = calls.some(([, , saved]) => saved > 0)
  if (count > best) {
    const message = remade
      ? `Right answer, but fib(${n}) took ${count} calls. Your lines make a new, empty cache on every call. Use the one above fib, which every call shares.`
      : filled
      ? `Right answer, but fib(${n}) took ${count} calls, and ${best} is enough. The cache gets filled, but some answers are still worked out twice.`
      : `Right answer, but fib(${n}) took ${count} calls${count >= without ? ', as many as with no cache' : ''}. Is the cache checked before the work, and filled after it?`
    return { kind: 'too-many', message }
  }
  // The first time, every fib(2) and up has to be worked out from smaller calls, or from two answers already saved.
  // Otherwise something other than the cache saved the work.
  const first = new Map<number, number>()
  calls.forEach(([m], i) => first.has(m) || first.set(m, i))
  const ranBefore = (m: number, i: number) => (first.get(m) ?? Infinity) < i
  const fromCache = (m: number, i: number) => calls[i]![2] > 0 && ranBefore(m - 1, i) && ranBefore(m - 2, i)
  const given = [...first].filter(([m, i]) => m >= 2 && !calls.some(([, , , parent]) => parent === i) && !fromCache(m, i)).map(([m]) => m)
  if (given.length)
    return {
      kind: 'shortcut',
      message: `Right answer, but fib(${Math.min(...given)}) never called fib again. Keep fib(n-1) + fib(n-2), and let the cache do the saving.`,
    }
  if (!filled) return { kind: 'cache-empty', message: 'Right answer, but the cache stayed empty. Save each answer in cache[n].' }
  return null
}

function explainError(e: { type: string; message: string; line: number | null }): Failed {
  const at = e.line ? `Line ${e.line}: ` : ''
  const name = /name '(\w+)'/.exec(e.message)?.[1] ?? /variable '(\w+)'/.exec(e.message)?.[1]
  const say: Record<string, string> = {
    SyntaxError: 'Python can’t read this line. Look for a missing colon, bracket or quote.',
    IndentationError: 'the spaces at the start don’t match the lines around it.',
    TabError: 'the spaces at the start don’t match the lines around it.',
    NameError: `Python doesn’t know the name ${name}. Check the spelling.`,
    UnboundLocalError: `${name} is used before it has a value.`,
    KeyError: `cache[${e.message}] isn’t there yet. Check it’s in the cache before reading it.`,
    TypeError: /NoneType/.test(e.message) ? 'one of the calls gave nothing back. Does every way through fib end in a return?' : 'two things here don’t fit together.',
    RecursionError: 'fib kept calling itself without getting smaller.',
  }
  const text = at + (say[e.type] ?? 'Python stopped here.')
  return { pass: false, kind: 'error', line: e.line ?? undefined, message: text[0]!.toUpperCase() + text.slice(1), detail: `${e.type}: ${e.message.replace(/ on line \d+/, '')}` }
}
