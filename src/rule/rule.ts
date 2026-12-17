// spec: RL-M3-05. The learner's own rule. Claude only says what each line does (netlify/functions/rule.ts).
// This file does the rest: it runs those steps in the learner's order, mistakes included, and picks the message.
import { runFib } from '../engine/trace'
import { ORDER_MESSAGES } from '../python/blocks'

export const MAX_LINES = 8
export const MAX_RULE = 600

/** When a step happens. "else" is the other side of the last question asked. */
export const WHENS = ['always', 'saved', 'missing', 'else'] as const
export type When = (typeof WHENS)[number]

/** Everything a line can be read as, in the words the learner sees. */
export const READ_AS = {
  look: 'looks in the cache',
  get: 'takes the saved answer',
  work: 'works out fib(n-1) + fib(n-2)',
  first: 'works out fib(n-1)',
  second: 'works out fib(n-2)',
  add: 'adds the two together',
  save: 'saves the answer',
  return: 'gives the answer back',
  reset: 'makes a new cache',
  other: 'does something else',
  nothing: 'no step here',
  unclear: 'not clear yet',
}
export type Does = keyof typeof READ_AS
export const DOES = Object.keys(READ_AS) as Does[]
const ONLY_WHEN: Record<When, string> = { always: '', saved: 'if it’s in the cache: ', missing: 'if it’s not in the cache: ', else: 'otherwise: ' }

export interface Step {
  when: When
  do: Does
  /** Saves or returns a variable by name, like "return ans", so something in this call must have set it. */
  named?: boolean
}
export interface ReadLine {
  text: string
  steps: Step[]
}

/** Whether a reply from outside is a list of steps this file knows how to run. */
export const areSteps = (x: unknown): x is Step[] => Array.isArray(x) && x.length > 0 && x.every((s) => WHENS.includes(s?.when) && DOES.includes(s?.do) && ['undefined', 'boolean'].includes(typeof s.named))

/** The lines as written, indents included. Blank ones don't count. */
export const linesOf = (text: string) => text.split('\n').map((l) => l.trimEnd()).filter(Boolean)

/** One line's reading: "if it's in the cache: gives the answer back". */
export const readingOf = ({ steps }: ReadLine) => steps.map((s, i) => (i && steps[i - 1]!.when === s.when ? ', then ' : i ? '; ' : '') + (i && steps[i - 1]!.when === s.when ? '' : ONLY_WHEN[s.when]) + READ_AS[s.do]).join('')

type Event = Does | 'ask'
type End = 'returned' | 'nothing-returned' | 'no-answer-to-save' | 'no-answer-to-return' | 'no-saved-answer' | 'missing-part'

/** One call, followed exactly as written. "The answer" is the one it just worked out or, failing that, the saved one. A named variable is only ever the first. */
function follow(steps: Step[], cache: Map<number, number>, n: number, fib: (n: number) => number): { end: End; value?: number; log: Event[]; at: number } {
  const log: Event[] = []
  let [answer, first, second]: (number | undefined)[] = []
  let applies = true
  for (const [at, step] of steps.entries()) {
    const stop = (end: End, value?: number) => ({ end, value, log, at })
    const before = steps[at - 1]?.when ?? 'always'
    if (step.when === 'else' && before !== 'else') applies = !applies
    if ((step.when === 'saved' || step.when === 'missing') && before !== step.when) {
      log.push('ask')
      applies = cache.has(n) === (step.when === 'saved')
    }
    if (step.when !== 'always' && !applies) continue
    log.push(step.do)
    if (step.do === 'work') answer = fib(n - 1) + fib(n - 2)
    if (step.do === 'first') first = fib(n - 1)
    if (step.do === 'second') second = fib(n - 2)
    if (step.do === 'add') {
      if (first === undefined || second === undefined) return stop('missing-part')
      answer = first + second
    }
    if (step.do === 'get') {
      if (!cache.has(n)) return stop('no-saved-answer')
      answer = cache.get(n)
    }
    if (step.do === 'save' || step.do === 'return') {
      if (!step.named) answer ??= cache.get(n)
      if (answer === undefined) return stop(step.do === 'save' ? 'no-answer-to-save' : 'no-answer-to-return')
      if (step.do === 'return') return stop('returned', answer)
      cache.set(n, answer)
    }
  }
  return { end: 'nothing-returned', log, at: steps.length }
}

/** The whole run of fib(n). null means it broke before giving an answer. */
export function runRule(steps: Step[], n: number): { value: number | null; count: number } {
  const cache = new Map<number, number>()
  let count = 0
  const fib = (n: number): number => {
    count++
    if (n < 2) return n
    const { end, value } = follow(steps, cache, n, fib)
    if (end !== 'returned') throw new Error(end)
    return value!
  }
  try {
    return { value: fib(n), count }
  } catch {
    return { value: null, count }
  }
}

export const RULE_MESSAGES = {
  ...ORDER_MESSAGES,
  'look-only': 'This looks in the cache, but doesn’t say what to do when the answer is there.',
  'no-work': 'The cache starts out empty. Nothing here says how to get an answer the first time.',
  'no-work-when-missing': 'When the answer isn’t in the cache, this never works it out.',
  half: 'This only has part of the answer. fib(n) is fib(n-1) and fib(n-2), added together.',
  'get-early': 'The first time fib runs, the cache is empty, so there’s no saved answer to use.',
  'no-check': 'This never gets to looking in the cache, so fib can’t tell when it already has an answer.',
  'works-anyway': 'Even when the answer is already in the cache, this works it out again.',
  'no-save': 'This looks in the cache, but a new answer never gets put there.',
  'no-return': 'This never gives its answer back to the call that asked.',
  'no-return-when-missing': 'When the answer isn’t in the cache yet, this never gives one back.',
  'no-return-when-saved': 'When the answer is already in the cache, this never gives it back.',
  'unset-when-saved': 'When the answer is already in the cache, nothing has set the variable this uses.',
  'work-twice': 'This works the answer out more than once.',
}
export type RuleProblem = keyof typeof RULE_MESSAGES

const isWork = (e: Event) => e === 'work' || e === 'first' || e === 'second'

/** Why a rule that doesn't work doesn't: follows one call with an empty cache, then one whose answer is already saved. */
export function ruleProblem(steps: Step[]): RuleProblem {
  const has = (d: Does) => steps.some((s) => s.do === d)
  const asks = steps.some((s) => s.when !== 'always')
  if (!has('work') && !has('first') && !has('second')) return has('look') && !asks ? 'look-only' : 'no-work'

  const fresh = follow(steps, new Map(), 5, () => 1)
  const worked = fresh.log.includes('work') || fresh.log.includes('add')
  if (fresh.end === 'missing-part' || (!worked && fresh.log.some(isWork))) return 'half'
  if (fresh.end === 'no-answer-to-save') return 'save-early'
  if (fresh.end === 'no-answer-to-return') return 'return-early'
  if (fresh.end === 'no-saved-answer') return 'get-early'
  if (!worked) return 'no-work-when-missing'

  const again = follow(steps, new Map([[5, 1]]), 5, () => 1)
  const firstWork = again.log.findIndex(isWork)
  const asked = again.log.indexOf('ask')
  if (fresh.end === 'nothing-returned' && has('return')) return 'no-return-when-missing'
  if (firstWork >= 0 && (asked < 0 || asked > firstWork)) {
    if (asked > firstWork) return 'late-check'
    return again.log.includes('look') ? 'look-only' : 'no-check'
  }
  if (fresh.end === 'nothing-returned') return 'no-return'
  if (firstWork >= 0) return 'works-anyway'
  if (again.end === 'no-answer-to-save' || again.end === 'no-answer-to-return') return 'unset-when-saved'
  if (again.end !== 'returned') return 'no-return-when-saved'
  if (!fresh.log.includes('save')) return steps.some((s, i) => i > fresh.at && s.do === 'save' && s.when !== 'saved') ? 'return-before-save' : 'no-save'
  return 'work-twice'
}

export type Verdict = { pass: true; count: number } | { pass: false; message: string }

export function judgeRule(lines: ReadLine[]): Verdict {
  const fail = (message: string): Verdict => ({ pass: false, message })
  const quote = (d: Does) => {
    const text = lines.find((l) => l.steps.some((s) => s.do === d))?.text.trim()
    return text && `“${text.length > 60 ? `${text.slice(0, 60)}…` : text}”`
  }
  const [unclear, other, reset] = [quote('unclear'), quote('other'), quote('reset')]
  if (unclear) return fail(`${unclear} isn’t clear yet. What exactly should fib do there?`)
  if (other) return fail(`${other} does something else. fib(n) is fib(n-1) + fib(n-2), and that whole answer is the one to keep and give back.`)
  if (reset) return fail(`${reset} would make a new, empty cache every time fib is called. You already have one to use.`)
  const steps = lines.flatMap((l) => l.steps).filter((s) => s.do !== 'nothing')
  if (!steps.length) return fail('This doesn’t say what fib should do yet. When fib(3) is called, what happens first?')
  const { value, count } = runRule(steps, 5)
  const best = runFib(5, true)
  if (value === best[0]!.value && count === best.length) return { pass: true, count }
  const without = runFib(5, false).length
  const cost = value === null || count < without ? '' : ` fib(5) ${count === without ? 'still' : 'now'} takes ${count} calls.`
  return fail(RULE_MESSAGES[ruleProblem(steps)] + cost)
}
