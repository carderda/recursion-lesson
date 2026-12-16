// spec: RL-M3-05. The learner's own rule. Claude only says what each line does (netlify/functions/rule.ts).
// This file does the rest: it runs those steps in the learner's order, mistakes included, and picks the message.
import { runFib } from '../engine/trace'
import { ORDER_MESSAGES, type BlockId } from '../python/blocks'

export const MAX_LINES = 8
export const MAX_RULE = 600

/** Everything a line can be read as. */
export const DOES = ['check', 'look', 'missing', 'work', 'save', 'return', 'other', 'nothing', 'unclear'] as const
export type Does = (typeof DOES)[number]
export interface ReadLine {
  text: string
  does: Does[]
}

/** What the learner sees next to each of their lines. */
export const READ_AS: Record<Does, string> = {
  check: 'if it’s in the cache, gives it back',
  look: 'looks in the cache',
  missing: 'if it’s not in the cache, does this',
  work: 'works out fib(n-1) + fib(n-2)',
  save: 'saves the answer',
  return: 'gives the answer back',
  other: 'does something else',
  nothing: 'no step here',
  unclear: 'not clear yet',
}

export const linesOf = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean)

export interface Step {
  do: BlockId
  /** Only happens when the answer isn't in the cache. */
  ifMissing?: boolean
}

/**
 * The steps in the order they were written.
 * "If it's there" followed by "return it" is one check. One sum split over several lines is one step.
 * "If it's not there" covers the rest of its line, or, on a line of its own, the working out and saving that follow.
 */
export function stepsOf(lines: ReadLine[]): Step[] {
  const steps: Step[] = []
  let looked = false
  let missing: 'line' | 'next' | null = null
  for (const line of lines) {
    if (missing === 'line') missing = null
    for (const [i, d] of line.does.entries()) {
      if (d === 'missing') missing = i < line.does.length - 1 ? 'line' : 'next'
      if (d === 'look') looked = true
      if (d !== 'check' && d !== 'work' && d !== 'save' && d !== 'return') continue
      if (missing === 'next' && d !== 'work' && d !== 'save') missing = null
      const step = looked && d === 'return' ? 'check' : d
      looked = false
      if (step === 'work' && steps.at(-1)?.do === 'work') continue
      steps.push(missing ? { do: step, ifMissing: true } : { do: step })
    }
  }
  return steps
}

/** Follows the steps exactly as written, for every call. null means it broke before giving an answer. */
export function runRule(steps: Step[], n: number): { value: number | null; count: number } {
  const cache = new Map<number, number>()
  let count = 0
  const fib = (n: number): number => {
    count++
    if (n < 2) return n
    const saved = cache.get(n)
    let answer = steps.some((s) => s.ifMissing) ? saved : undefined
    for (const step of steps) {
      if (step.ifMissing && saved !== undefined) continue
      if (step.do === 'check' && cache.has(n)) return cache.get(n)!
      if (step.do === 'work') answer = fib(n - 1) + fib(n - 2)
      if (step.do === 'save' || step.do === 'return') {
        if (answer === undefined) throw new Error('no answer yet')
        if (step.do === 'return') return answer
        cache.set(n, answer)
      }
    }
    throw new Error('nothing returned')
  }
  try {
    return { value: fib(n), count }
  } catch {
    return { value: null, count }
  }
}

export type RuleProblem = 'look-only' | 'no-work' | 'no-check' | 'no-save' | 'no-return' | 'no-return-when-saved' | 'late-check' | 'save-early' | 'return-early' | 'return-before-save' | 'work-twice'

export const RULE_MESSAGES: Record<RuleProblem, string> = {
  ...ORDER_MESSAGES,
  'look-only': 'This looks in the cache, but doesn’t say what to do when the answer is there.',
  'no-work': 'The cache starts out empty. Nothing here says how to get an answer the first time.',
  'no-check': 'This never gets to looking in the cache, so fib can’t tell when it already has an answer.',
  'no-save': 'This looks in the cache, but nothing ever gets put there.',
  'no-return': 'This never gives its answer back to the call that asked.',
  'no-return-when-saved': 'When the answer is already in the cache, this never gives it back.',
  'work-twice': 'This works the answer out more than once.',
}

/** Why a rule that doesn't work doesn't. Follows the first call, when the cache is still empty, and reports what it hits. */
export function ruleProblem(steps: Step[], looks = false): RuleProblem {
  const uses = (s: Step) => s.do === 'check' || !!s.ifMissing
  if (!steps.some((s) => s.do === 'work')) return looks && !steps.some(uses) ? 'look-only' : 'no-work'
  const done: Step[] = []
  const did = (x: BlockId) => done.some((s) => s.do === x)
  let returned = false
  for (const step of steps) {
    if (step.do === 'save' && !did('work')) return 'save-early'
    if (step.do === 'return' && !did('work')) return 'return-early'
    done.push(step)
    // Once it's saved, giving back what's in the cache is as good as returning the answer.
    returned = step.do === 'return' || (step.do === 'check' && did('save'))
    if (returned) break
  }
  const firstWork = done.findIndex((s) => s.do === 'work')
  if (!done.slice(0, firstWork + 1).some(uses)) {
    if (looks) return 'look-only'
    if (done.some(uses)) return 'late-check'
    return returned ? 'no-check' : 'no-return'
  }
  if (!returned) return 'no-return'
  if (!did('save')) return steps.some((s) => s.do === 'save') ? 'return-before-save' : 'no-save'
  if (done.filter((s) => s.do === 'work').length > 1) return 'work-twice'
  return 'no-return-when-saved'
}

export type Verdict = { pass: true; count: number } | { pass: false; message: string }

export function judgeRule(lines: ReadLine[]): Verdict {
  const line = (d: Does) => lines.findIndex((l) => l.does.includes(d)) + 1
  if (line('unclear')) return { pass: false, message: `Line ${line('unclear')} isn’t clear yet. What exactly should fib do there?` }
  if (line('other')) return { pass: false, message: `Line ${line('other')} does something else. fib(n) is fib(n-1) + fib(n-2), and that whole answer is the one to keep and give back.` }
  const steps = stepsOf(lines)
  if (!steps.length && !line('look')) return { pass: false, message: 'This doesn’t say what fib should do yet. When fib(3) is called, what happens first?' }
  const { value, count } = runRule(steps, 5)
  const best = runFib(5, true)
  if (value === best[0]!.value && count === best.length) return { pass: true, count }
  const without = runFib(5, false).length
  const cost = value === null || count < without ? '' : ` fib(5) ${count === without ? 'still' : 'now'} takes ${count} calls.`
  return { pass: false, message: RULE_MESSAGES[ruleProblem(steps, !!line('look'))] + cost }
}
