import { loadPyodide, type PyodideInterface } from 'pyodide'
import { beforeAll, describe, expect, it } from 'vitest'
import { runFib } from '../engine/trace'
import { toPython, type BlockId } from '../python/blocks'
import harness from '../python/harness.py?raw'
import { buildSource, SKELETON } from '../python/judge'
import { judgeRule, linesOf, ruleProblem, RULE_MESSAGES, runRule, stepsOf, type Does, type ReadLine } from './rule'

const STEPS: BlockId[] = ['check', 'work', 'save', 'return']
const upTo = (k: number): BlockId[][] => (k === 0 ? [[]] : [...upTo(k - 1), ...upTo(k - 1).filter((s) => s.length === k - 1).flatMap((s) => STEPS.map((x) => [...s, x]))])
const all = upTo(5)
const lines = (...does: Does[][]): ReadLine[] => does.map((d, i) => ({ text: `line ${i + 1}`, does: d }))

let py: PyodideInterface
beforeAll(async () => {
  py = await loadPyodide()
  py.runPython(harness)
}, 60_000)

describe('[RL-M3-05] the learner’s own rule', () => {
  it('[RL-M3-05] every order of up to 4 steps does here what it does in real Python', () => {
    for (const steps of upTo(4).filter((s) => s.length)) {
      const real = JSON.parse(py.globals.get('run_lesson')(buildSource(toPython(steps)), SKELETON.length))
      const ours = runRule(steps.map((s) => ({ do: s })), 5)
      expect(ours.value, steps.join(' ')).toBe(real.ok ? real.runs[0].value : null)
      if (ours.value !== null) expect(ours.count, steps.join(' ')).toBe(real.runs[0].count)
    }
  })
  it('[RL-M3-05] no order passes unless it gives the right answer in the fewest calls', () => {
    expect(all.length).toBe(1 + 4 + 16 + 64 + 256 + 1024)
    for (const raw of all) {
      const { value, count } = runRule(stepsOf(lines(...raw.map((s) => [s]))), 5)
      expect(judgeRule(lines(...raw.map((s) => [s]))).pass, raw.join(' ')).toBe(value === 5 && count === runFib(5, true).length)
    }
  })
  it('[RL-M3-05] every message is true of the rule that gets it', () => {
    for (const raw of all.filter((r) => r.length)) {
      const steps = stepsOf(lines(...raw.map((s) => [s])))
      if (judgeRule(lines(...raw.map((s) => [s]))).pass) continue
      const names = steps.map((s) => s.do)
      const [c, w, s, r] = STEPS.map((x) => (names.includes(x) ? names.indexOf(x) : Infinity)) as [number, number, number, number]
      const truth: Record<string, boolean> = {
        'no-work': w === Infinity,
        'save-early': s < w,
        'return-early': r < w,
        'late-check': w < c && c < r,
        'no-check': c > r,
        'no-return': r === Infinity,
        'no-save': s === Infinity && c < w,
        'return-before-save': w < r && r < s,
        'work-twice': names.filter((x) => x === 'work').length > 1,
      }
      const problem = ruleProblem(steps)
      expect(truth[problem], `${raw.join(' ')}: ${problem}`).toBe(true)
    }
  })
  it('[RL-M3-05] a complete rule passes however the lines are split', () => {
    const good = [
      lines(['check'], ['work'], ['save'], ['return']),
      lines(['check', 'work', 'save', 'return']),
      lines(['look'], ['check'], ['nothing'], ['work'], ['work'], ['save', 'return']),
      lines(['look'], ['return'], ['work'], ['save'], ['return']), // "if n in cache" / "return it"
      lines(['missing'], ['work'], ['save'], ['return']), // "if n not in cache:" / ... / "return cache[n]"
      lines(['missing', 'work', 'save'], ['return']),
      lines(['check'], ['missing', 'work', 'save', 'return']),
      lines(['check'], ['work'], ['save'], ['check']),
    ]
    for (const g of good) expect(judgeRule(g)).toEqual({ pass: true, count: 9 })
  })
  it('[RL-M3-05] mistakes are kept, and each gets its own message', () => {
    const say = (...d: Does[][]) => {
      const v = judgeRule(lines(...d))
      return v.pass ? 'PASS' : v.message
    }
    expect(say(['check'], ['work'], ['return'])).toBe(`${RULE_MESSAGES['no-save']} fib(5) still takes 15 calls.`)
    expect(say(['work'], ['save'], ['return'])).toBe(`${RULE_MESSAGES['no-check']} fib(5) still takes 15 calls.`)
    expect(say(['check'], ['work'], ['return'], ['save'])).toContain('stops when it returns')
    expect(say(['work'], ['save'], ['check'], ['return'])).toContain('By then the work is already done')
    expect(say(['check'], ['work'], ['save'])).toBe(RULE_MESSAGES['no-return'])
    expect(say(['check'])).toBe(RULE_MESSAGES['no-work'])
    expect(say(['look'], ['work'], ['save'], ['return'])).toContain(RULE_MESSAGES['look-only'])
    // "if it's not in the cache, work it out, save it and return it": nothing comes back when it is there
    expect(say(['missing', 'work', 'save', 'return'])).toBe(RULE_MESSAGES['no-return-when-saved'])
    expect(say(['check'], ['work'], ['save'], ['work'], ['return'])).toContain(`${RULE_MESSAGES['work-twice']} fib(5) now takes`)
    expect(say(['check'], ['other'], ['save'], ['return'])).toContain('Line 2 does something else')
    expect(say(['nothing'])).toContain('what happens first')
    expect(new Set(Object.values(RULE_MESSAGES)).size).toBe(Object.keys(RULE_MESSAGES).length)
  })
  it('[RL-M3-05] an unclear line is asked about, never skipped', () => {
    expect(judgeRule(lines(['check'], ['unclear'], ['work'], ['save'], ['return']))).toEqual({ pass: false, message: expect.stringContaining('Line 2') })
  })
  it('[RL-M3-05] blank lines and indents don’t count', () => expect(linesOf('  a\n\n   \n b ')).toEqual(['a', 'b']))
})
