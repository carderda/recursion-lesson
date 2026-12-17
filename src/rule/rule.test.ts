import { loadPyodide, type PyodideInterface } from 'pyodide'
import { beforeAll, describe, expect, it } from 'vitest'
import { runFib } from '../engine/trace'
import harness from '../python/harness.py?raw'
import { buildSource } from '../python/judge'
import { judgeRule, linesOf, readingOf, ruleProblem, RULE_MESSAGES, runRule, type Does, type ReadLine, type RuleProblem, type Step, type When } from './rule'

const WHEN: Record<string, When> = { '+': 'saved', '-': 'missing', '~': 'else' }
/** "+return" happens when it's saved, "-work" when it isn't, "~work" otherwise, "work" always. "return!" names a variable. */
const step = (s: string): Step => s.endsWith('!') ? { ...step(s.slice(0, -1)), named: true } : (WHEN[s[0]!] ? { when: WHEN[s[0]!]!, do: s.slice(1) as Does } : { when: 'always', do: s as Does })
const lines = (...each: string[]): ReadLine[] => each.map((l, i) => ({ text: `line ${i + 1}`, steps: l.split(' ').map(step) }))

/** The same steps as real Python, with a real if/else. "The answer" is the new one or, failing that, the saved one. */
const PY: Partial<Record<Does, string[]>> = {
  get: ['ans = cache[n]'],
  work: ['ans = fib(n-1) + fib(n-2)'],
  save: ["if 'ans' not in locals(): ans = cache[n]", 'cache[n] = ans'],
  return: ["if 'ans' not in locals(): ans = cache[n]", 'return ans'],
}
const python = (steps: Step[]) =>
  steps.flatMap(({ when, do: d, named }, i) => {
    const head = when === 'always' || steps[i - 1]?.when === when ? [] : [{ saved: 'if n in cache:', missing: 'if n not in cache:', else: 'else:' }[when]]
    return [...head, ...PY[d]!.slice(named ? 1 : 0).map((l) => (when === 'always' ? l : `    ${l}`))]
  }).join('\n')

const ACTS = [...Object.keys(PY), 'save!', 'return!']
const ALL = ['', '+', '-', '~'].flatMap((w) => ACTS.map((a) => step(w + a)))
const follows = (s: Step, before?: Step) => s.when !== 'else' || (!!before && before.when !== 'always')
const upTo = (k: number): Step[][] => (k ? [...upTo(k - 1), ...upTo(k - 1).filter((r) => r.length === k - 1).flatMap((r) => ALL.filter((s) => follows(s, r.at(-1))).map((s) => [...r, s]))] : [[]])
// Every rule of up to 3 steps, and an evenly spread sample of longer ones.
const rules = upTo(3).filter((r) => r.length)
let seed = 7
const pick = (k: number) => (seed = (seed * 48271) % 2147483647) % k
for (let i = 0; i < 6000; i++) {
  const r: Step[] = []
  while (r.length < 4 + (i % 4)) {
    const s = ALL[pick(ALL.length)]!
    if (follows(s, r.at(-1))) r.push(s)
  }
  rules.push(r)
}
const name = (r: Step[]) => r.map((s) => `${s.when} ${s.do}${s.named ? '!' : ''}`).join(' / ')

interface One { works: number; saved: boolean; looked: boolean; value: number | null; broke: boolean }
interface Real { value: number | null; count: number; fresh: One; again: One }
const REAL = `
import json
def _one(source, filled):
    space = {}
    exec(source, space)
    real, works = space["fib"], []
    cache = space["cache"]
    if filled: cache[5] = 1
    class Seen(dict):
        saved = looked = False
        def __contains__(self, k): Seen.looked = True; return super().__contains__(k)
        def __getitem__(self, k): Seen.looked = True; return super().__getitem__(k)
        def __setitem__(self, k, v): Seen.saved = True; super().__setitem__(k, v)
    space["cache"] = Seen(cache)
    space["fib"] = lambda n: works.append(n) or 1
    try: value, broke = real(5), False
    except Exception: value, broke = None, True
    return {"works": len(works) / 2, "saved": Seen.saved, "looked": Seen.looked, "value": value, "broke": broke}
def _all(sources):
    out = []
    for s in json.loads(sources):
        try: r = record(s, 5)
        except Exception: r = {"value": None, "count": 0}
        out.append({"value": r["value"], "count": r["count"], "fresh": _one(s, False), "again": _one(s, True)})
    return json.dumps(out)
`
let real: Real[]
beforeAll(async () => {
  const py: PyodideInterface = await loadPyodide()
  py.runPython(harness + REAL)
  real = JSON.parse(py.globals.get('_all')(JSON.stringify(rules.map((r) => buildSource(python(r))))))
}, 120_000)

const oneLine = (r: Step[]): ReadLine[] => [{ text: 'x', steps: r }]

describe('[RL-M3-05] the learner’s own rule', () => {
  it('[RL-M3-05] thousands of rules do here what they do in real Python, if and else included', () => {
    expect(rules.length).toBeGreaterThan(8000)
    rules.forEach((r, i) => {
      const { value, count } = runRule(r, 5)
      expect(value, name(r)).toBe(real[i]!.value)
      if (value !== null) expect(count, name(r)).toBe(real[i]!.count)
    })
  })
  it('[RL-M3-05] a rule passes exactly when real Python gets the answer in the fewest calls', () => {
    const passes = rules.filter((r, i) => {
      const ok = judgeRule(oneLine(r)).pass
      expect(ok, name(r)).toBe(real[i]!.value === 5 && real[i]!.count === runFib(5, true).length)
      return ok
    })
    expect(passes.length).toBeGreaterThan(20)
  })
  it('[RL-M3-05] every message is true of the rule that gets it', () => {
    const seen = new Set<RuleProblem>()
    rules.forEach((r, i) => {
      if (judgeRule(oneLine(r)).pass) return
      const { fresh, again } = real[i]!
      const has = (d: Does) => r.some((s) => s.do === d)
      const asks = r.some((s) => s.when !== 'always')
      const truth: Partial<Record<RuleProblem, boolean>> = {
        'no-work': !has('work'),
        'no-work-when-missing': fresh.works === 0 && !fresh.broke,
        'save-early': fresh.works === 0 && fresh.broke && has('save'),
        'return-early': fresh.works === 0 && fresh.broke && has('return'),
        'get-early': fresh.broke && has('get'),
        'no-return-when-missing': fresh.value === null && !fresh.broke && has('return'),
        'no-return': fresh.value === null && !has('return'),
        'no-return-when-saved': again.value === null,
        'no-check': again.works > 0 && again.saved && !again.looked,
        'no-cache': again.works > 0 && !again.saved && !again.looked,
        'late-check': again.works > 0 && again.looked,
        'works-anyway': again.works > 0 && asks,
        'return-before-save': !fresh.saved && fresh.value !== null && has('save'),
        'no-save': !fresh.saved && asks,
        'unset-when-saved': again.broke && r.some((s) => s.named),
        'work-twice': fresh.works > 1,
      }
      const problem = ruleProblem(r)
      seen.add(problem)
      expect(truth[problem], `${name(r)}: ${problem}`).toBe(true)
    })
    expect(seen.size).toBe(16)
  })
  it('[RL-M3-05] a complete rule passes however the lines are split', () => {
    for (const good of [
      ['+return', 'work', 'save', 'return'],
      ['+return', '~work', '~save ~return'],
      ['look', '+return', 'nothing', '~work', 'save', 'return'], // "if n in cache" / "return it" / "else"
      ['+return', 'first', 'second', 'add', 'save', 'return'],
      ['look', '-work -save', 'return'],
      ['-work -save return'], // "If it's not there, work it out and save it. Then return it."
      ['look', '+get', 'nothing', '~work', '~save', 'return'], // ans = cache[n], else ...
      ['-work -save', 'nothing', '+return'],
      ['+return work save return'],
    ])
      expect(judgeRule(lines(...good)), good.join(' / ')).toEqual({ pass: true, count: 9 })
  })
  it('[RL-M3-05] mistakes are kept, and each gets its own message', () => {
    const say = (...d: string[]) => {
      const v = judgeRule(lines(...d))
      return v.pass ? 'PASS' : v.message
    }
    expect(say('+return', 'work', 'return')).toBe(`${RULE_MESSAGES['no-save']} fib(5) still takes 15 calls.`)
    expect(say('work', 'save', 'return')).toBe(`${RULE_MESSAGES['no-check']} fib(5) still takes 15 calls.`)
    // fib(x) = fib(x-1) + fib(x-2) / fib(1) = 1 / build a dictionary / new answers get added to it
    expect(say('work', 'nothing', 'nothing', 'save')).toBe(RULE_MESSAGES['no-check'])
    expect(say('+return', 'work', 'return', 'save')).toContain('stops when it returns')
    expect(say('work', 'save', '+return', 'return')).toContain('after the work is already done')
    expect(say('+return', 'work', 'save')).toBe(RULE_MESSAGES['no-return-when-missing'])
    expect(say('+return')).toBe(RULE_MESSAGES['no-work'])
    expect(say('look', 'work', 'save', 'return')).toContain(RULE_MESSAGES['look-only'])
    expect(say('-work -save -return')).toBe(RULE_MESSAGES['no-return-when-saved'])
    // if n not in cache: ans = ..., cache[n] = ans / return ans
    expect(say('look', '-work', '-save!', 'return!')).toBe(RULE_MESSAGES['unset-when-saved'])
    expect(say('-work -save', '~return')).toBe(RULE_MESSAGES['no-return-when-missing'])
    expect(say('+return', 'first', 'save', 'return')).toBe(RULE_MESSAGES.half)
    expect(say('+return', 'first', 'add', 'save', 'return')).toBe(RULE_MESSAGES.half)
    // ans = fib(n-1) + fib(n-2) / cache[n] = fib(n-1) + fib(n-2)
    expect(say('+return', 'work', 'work save', 'return')).toContain(`${RULE_MESSAGES['work-twice']} fib(5) now takes`)
    expect(say('reset', '+return', 'work', 'save', 'return')).toContain('“line 1” would start a new cache')
    expect(say('+return', 'other', 'save', 'return')).toContain('“line 2” isn’t fib(n-1)')
    expect(say('+return', 'unclear', 'work', 'save', 'return')).toContain('“line 2” isn’t clear')
    expect(say('nothing')).toContain('do first')
    expect(new Set(Object.values(RULE_MESSAGES)).size).toBe(Object.keys(RULE_MESSAGES).length)
  })
  it('[RL-M3-05] the reading says when each step happens', () => {
    expect(readingOf(lines('+return')[0]!)).toBe('if saved: gives it back')
    expect(readingOf(lines('-work -save return')[0]!)).toBe('if not saved: works it out, then saves it; gives it back')
  })
  it('[RL-M3-05] blank lines don’t count, and indents are kept', () => expect(linesOf('a \n\n   \n  b ')).toEqual(['a', '  b']))
})
