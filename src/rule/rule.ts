// spec: RL-M3-05. The learner's own rule. Claude only says what each line does (netlify/functions/rule.ts).
// This file does the rest: it runs those steps in the learner's order, mistakes included, and picks the message.
import { runFib } from '../engine/trace'
import { ORDER_MESSAGES, type BlockId } from '../python/blocks'

export const MAX_LINES = 8
export const MAX_RULE = 600

/** Everything a line can be read as. The first four are the steps of the rule. */
export const DOES = ['check', 'work', 'save', 'return', 'look', 'nothing', 'unclear'] as const
export type Does = (typeof DOES)[number]
export interface ReadLine {
  text: string
  does: Does[]
}

/** What the learner sees next to each of their lines. */
export const READ_AS: Record<Does, string> = {
  check: 'if it’s in the cache, gives it back',
  work: 'works out fib(n-1) + fib(n-2)',
  save: 'saves the answer',
  return: 'gives the answer back',
  look: 'looks in the cache',
  nothing: 'no step here',
  unclear: 'not clear yet',
}

export const linesOf = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean)

/** The steps in the order they were written. One sum split over several lines is still one step. */
export function stepsOf(lines: ReadLine[]): BlockId[] {
  const steps = lines.flatMap((l) => l.does).filter((d) => d === 'check' || d === 'work' || d === 'save' || d === 'return')
  return steps.filter((d, i) => !(d === 'work' && steps[i - 1] === 'work'))
}

/** Follows the steps exactly as written, for every call. null means it broke before giving an answer. */
export function runRule(steps: BlockId[], n: number): { value: number | null; count: number } {
  const cache = new Map<number, number>()
  let count = 0
  const fib = (n: number): number => {
    count++
    if (n < 2) return n
    let answer: number | undefined
    for (const step of steps) {
      if (step === 'check' && cache.has(n)) return cache.get(n)!
      if (step === 'work') answer = fib(n - 1) + fib(n - 2)
      if (step === 'save' || step === 'return') {
        if (answer === undefined) throw new Error('no answer yet')
        if (step === 'return') return answer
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

export type RuleProblem = 'look-only' | 'no-work' | 'no-check' | 'no-save' | 'no-return' | 'late-check' | 'save-early' | 'return-early' | 'return-before-save' | 'work-twice'

export const RULE_MESSAGES: Record<RuleProblem, string> = {
  ...ORDER_MESSAGES,
  'look-only': 'This looks in the cache, but doesn’t say what to do when the answer is there.',
  'no-work': 'The cache starts out empty. Nothing here says how to get an answer the first time.',
  'no-check': 'This never looks in the cache, so fib can’t tell when it already has an answer.',
  'no-save': 'This looks in the cache, but nothing ever gets put there.',
  'no-return': 'This never gives its answer back to the call that asked.',
  'work-twice': 'This works the answer out more than once.',
}

/** The first thing that stops the rule from working. null means it works. */
export function ruleProblem(raw: BlockId[], looks = false): RuleProblem | null {
  // "Give back what's in the cache" at the end, after saving, is a fine way to return the answer.
  const steps = raw.map((s, i) => (s === 'check' && raw.indexOf('check') < i && raw.indexOf('save') >= 0 && raw.indexOf('save') < i ? 'return' : s))
  const at = (s: BlockId) => steps.indexOf(s)
  if (at('work') < 0) return looks && at('check') < 0 ? 'look-only' : 'no-work'
  if (at('check') < 0) return looks ? 'look-only' : 'no-check'
  if (at('work') < at('check')) return 'late-check'
  if (at('return') < 0) return 'no-return'
  if (at('return') < at('work')) return 'return-early'
  if (at('save') < 0) return 'no-save'
  if (at('save') < at('work')) return 'save-early'
  if (at('return') < at('save')) return 'return-before-save'
  if (steps.slice(0, at('return')).filter((s) => s === 'work').length > 1) return 'work-twice'
  return null
}

export type Verdict = { pass: true; count: number } | { pass: false; message: string }

export function judgeRule(lines: ReadLine[]): Verdict {
  const unclear = lines.findIndex((l) => l.does.includes('unclear'))
  if (unclear >= 0) return { pass: false, message: `Line ${unclear + 1} isn’t clear yet. What exactly should fib do there?` }
  const steps = stepsOf(lines)
  const looks = lines.some((l) => l.does.includes('look'))
  if (!steps.length && !looks) return { pass: false, message: 'This doesn’t say what fib should do yet. When fib(3) is called, what happens first?' }
  const { value, count } = runRule(steps, 5)
  const problem = ruleProblem(steps, looks)
  if (!problem) return { pass: true, count }
  const without = runFib(5, false).length
  return { pass: false, message: RULE_MESSAGES[problem] + (value !== null && count >= without ? ` fib(5) still takes ${count} calls.` : '') }
}
