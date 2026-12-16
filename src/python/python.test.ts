import { loadPyodide, type PyodideInterface } from 'pyodide'
import { beforeAll, describe, expect, it } from 'vitest'
import { peakSpace, runFib } from '../engine/trace'
import { BLOCKS, checkOrder, ORDER_MESSAGES, toPython, TRAY, type BlockId } from './blocks'
import harness from './harness.py?raw'
import { buildSource, judge, SKELETON, type Outcome, type PythonReport } from './judge'

let py: PyodideInterface
beforeAll(async () => {
  py = await loadPyodide()
  py.runPython(harness)
}, 60_000)
const run = (lines: string): Outcome => judge(JSON.parse(py.globals.get('run_lesson')(buildSource(lines), SKELETON.length)) as PythonReport)

const orders = (xs: BlockId[]): BlockId[][] => (xs.length < 2 ? [xs] : xs.flatMap((x) => orders(xs.filter((y) => y !== x)).map((r) => [x, ...r])))
const GOOD: BlockId[] = ['check', 'work', 'save', 'return']

describe('[RL-M3-01] block order', () => {
  it('[RL-M3-01] accepts exactly one of the 24 orders', () => {
    const all = orders(['check', 'work', 'save', 'return'])
    expect(all).toHaveLength(24)
    expect(all.filter((o) => checkOrder(o) === null)).toEqual([GOOD])
  })
  it('[RL-M5-03] the accepted orders are exactly the ones that pass when run as real Python', () => {
    for (const o of orders(['check', 'work', 'save', 'return'])) expect(run(toPython(o)).pass, o.join(' ')).toBe(checkOrder(o) === null)
  })
  it('[RL-M3-01] each common wrong order has its own message', () => {
    expect(checkOrder(['work', 'save', 'return', 'check'])).toBe('late-check')
    expect(checkOrder(['check', 'save', 'work', 'return'])).toBe('save-early')
    expect(checkOrder(['check', 'return', 'work', 'save'])).toBe('return-early')
    expect(checkOrder(['check', 'work', 'return', 'save'])).toBe('return-before-save')
    expect(new Set(Object.values(ORDER_MESSAGES)).size).toBe(4)
    expect(checkOrder(TRAY)).not.toBeNull()
  })
  it('[RL-M3-02] every block has a plain and a Python form', () => {
    for (const b of Object.values(BLOCKS)) expect(b.plain && b.python && b.plain !== b.python).toBeTruthy()
  })
})

describe('[RL-M3-03] running the learner’s code', () => {
  const good = toPython(GOOD)
  it('[RL-M3-03] a good solution passes, and its calls match the engine', () => {
    const r = run(good)
    if (!r.pass) throw new Error(r.message)
    const strip = (t: typeof r.five) => t.map(({ value: _, ...c }) => c)
    expect(strip(r.five)).toEqual(strip(runFib(5, true)))
    expect(strip(r.six)).toEqual(strip(runFib(6, true)))
    expect(peakSpace(r.six)).toBe(6)
  })
  it('[RL-M3-03] indented, multi-line and commented answers work too', () => {
    expect(run('    if n in cache:\n        return cache[n]\n# work\n    cache[n] = fib(n-1) + fib(n-2)\n    return cache[n]').pass).toBe(true)
  })
  it('[RL-M3-03] no cache fails with "too many calls"', () => {
    expect(run('return fib(n-1) + fib(n-2)')).toMatchObject({ kind: 'too-many', message: expect.stringContaining('15 calls') })
  })
  it('[RL-M3-03] a syntax error names the line', () => {
    expect(run('if n in cache: return cache[n]\nanswer = fib(n-1) + fib(n-2\nreturn answer')).toMatchObject({ kind: 'error', line: 2 })
  })
  it('[RL-M3-03] a running error names the line', () => {
    expect(run('if n in cache: return cache[n]\nanswr = fib(n-1) + fib(n-2)\nreturn answer')).toMatchObject({ kind: 'error', line: 3, message: expect.stringContaining('answer') })
    expect(run('return cache[n]')).toMatchObject({ kind: 'error', line: 1 })
    expect(run('return fib(n)')).toMatchObject({ kind: 'error', line: 1, detail: expect.stringContaining('RecursionError') })
  })
  it('[RL-M3-03] wrong results are explained', () => {
    expect(run('')).toMatchObject({ kind: 'wrong', message: expect.stringContaining('nothing back') })
    expect(run('answer = fib(n-1) + fib(n-2) + 1\nreturn answer')).toMatchObject({ kind: 'wrong' })
    expect(run('return 5')).toMatchObject({ kind: 'wrong', message: expect.stringContaining('fib(6)') })
  })
  it('[RL-M3-03] a loop with no recursion is asked to keep the recursion', () => {
    expect(run('a, b = 0, 1\nfor _ in range(n): a, b = b, a + b\nreturn a')).toMatchObject({ kind: 'shortcut' })
  })
  it('[RL-M3-03] [RL-M4-02] extra base cases don’t pass as a cache, with or without one', () => {
    expect(run('if n == 2: return 1\nreturn fib(n-1) + fib(n-2)').pass).toBe(false)
    expect(run('if n == 2: return 1\nif n == 3: return 2\nreturn fib(n-1) + fib(n-2)')).toMatchObject({ kind: 'shortcut' })
    expect(run('if n == 2: return 1\n' + good)).toMatchObject({ kind: 'shortcut', message: expect.stringContaining('fib(2)') })
  })
  it('[RL-M3-03] an unused cache, and a cache that still repeats work, are both explained', () => {
    expect(run('global other\ntry: other\nexcept NameError: other = {}\nif n in other: return other[n]\nother[n] = fib(n-1) + fib(n-2)\nreturn other[n]')).toMatchObject({ kind: 'cache-empty' })
    expect(run('cache[n] = fib(n-1) + fib(n-2)\nreturn cache[n]')).toMatchObject({ kind: 'too-many', message: expect.stringContaining('gets filled') })
  })
  it('[RL-M3-03] a call that finds both its answers in the cache still counts as using it', () => {
    expect(run('if n in cache: return cache[n]\na = cache[n-2] if n-2 in cache else fib(n-2)\nb = cache[n-1] if n-1 in cache else fib(n-1)\ncache[n] = a + b\nreturn cache[n]').pass).toBe(true)
    expect(run('if n-2 not in cache: cache[n-2] = fib(n-2)\nif n-1 not in cache: cache[n-1] = fib(n-1)\nreturn cache[n-1] + cache[n-2]').pass).toBe(true)
    expect(run('if n == 4: return 3\nreturn fib(n-2) + fib(n-1)').pass).toBe(false)
  })
  it('[RL-M3-03] a cache made again on every call is named as the problem', () => {
    const message = expect.stringContaining('new, empty cache')
    expect(run('cache = {}\n' + good)).toMatchObject({ kind: 'too-many', message })
    expect(run('global cache\ncache = {}\n' + good)).toMatchObject({ kind: 'too-many', message })
  })
  it('[RL-M3-03] Python’s own words never mention hidden line numbers', () => {
    const r = run('if n in cache:\nreturn cache[n]')
    expect(r).toMatchObject({ kind: 'error', line: 2 })
    expect(!r.pass && r.detail).not.toMatch(/line \d/)
  })
  it('[RL-M4-02] a different working solution keeps its own call count', () => {
    const r = run('if n in cache: return cache[n]\na = fib(n-1)\nb = cache[n-2] if n-2 in cache else fib(n-2)\ncache[n] = a + b\nreturn cache[n]')
    expect(r.pass && r.five.length).toBe(7)
  })
})
