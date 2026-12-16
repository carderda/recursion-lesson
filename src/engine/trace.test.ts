import { describe, expect, it } from 'vitest'
import { earlierCall, firstRepeatOf, fromPython, peakSpace, runFib } from './trace'

describe('[RL-M1-02] trace engine', () => {
  it.each([
    [5, false, 15, 5],
    [5, true, 9, 5],
    [6, false, 25, 6],
    [6, true, 11, 6],
  ])('[RL-M1-02] fib(%i), cache %s: %i calls, space peaks at %i', (n, cache, calls, peak) => {
    const t = runFib(n, cache)
    expect(t).toHaveLength(calls)
    expect(peakSpace(t)).toBe(peak)
  })
  it('[RL-M1-02] gives the right answers, with fib(0) = 0 and fib(1) = 1', () => {
    for (const cache of [true, false]) expect([0, 1, 2, 3, 4, 5, 6].map((n) => runFib(n, cache)[0]!.value)).toEqual([0, 1, 1, 2, 3, 5, 8])
  })
  it('[RL-M1-02] a cached run only visits calls that are in the full tree', () => {
    const paths = new Set(runFib(6, false).map((c) => c.path))
    expect(runFib(6, true).every((c) => paths.has(c.path))).toBe(true)
  })
  it('[RL-M2-04] fib(3) is first repeated at call 11, after call 3', () => {
    const t = runFib(5, false)
    const again = firstRepeatOf(t, 3)
    expect([again.time, again.path, earlierCall(t, again)!.time]).toEqual([11, 'R', 3])
  })
  it('[RL-M3-03] rebuilds the same tree from Python rows, whichever side is called first', () => {
    expect(fromPython([[3, 1, 0, -1], [1, 2, 0, 0], [2, 2, 0, 0], [0, 3, 0, 2], [1, 3, 0, 2]]).map((c) => c.path)).toEqual(['', 'R', 'L', 'LR', 'LL'])
  })
  it('[RL-M3-03] a call that fits nowhere in the tree gets its own path', () => {
    const t = fromPython([[3, 1, 0, -1], [2, 2, 0, 0], [2, 2, 0, 0], [0, 2, 0, 0]])
    expect(new Set(t.map((c) => c.path)).size).toBe(4)
  })
})
