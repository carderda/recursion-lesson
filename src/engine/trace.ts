// spec: RL-M1-02. Runs fib for real and records every call. Every number on the page comes from here or from the learner's own run.

export interface Call {
  n: number
  /** Where the call sits in the tree: '' is the root, 'LR' is left then right. Both runs share one tree. */
  path: string
  /** Number of calls so far, counting this one. */
  time: number
  /** Calls started but not finished, counting this one. */
  open: number
  /** Answers in the cache when this call starts. */
  saved: number
  /** open + saved */
  space: number
  value: number
}

export function runFib(n: number, useCache: boolean): Call[] {
  const calls: Call[] = []
  const cache = new Map<number, number>()
  let open = 0
  const fib = (n: number, path: string): number => {
    open++
    const call: Call = { n, path, time: calls.length + 1, open, saved: cache.size, space: open + cache.size, value: 0 }
    calls.push(call)
    const hit = cache.get(n)
    if (n < 2) call.value = n
    else if (hit !== undefined) call.value = hit
    else {
      call.value = fib(n - 1, path + 'L') + fib(n - 2, path + 'R')
      if (useCache) cache.set(n, call.value)
    }
    open--
    return call.value
  }
  fib(n, '')
  return calls
}

export const peakSpace = (calls: Call[]) => Math.max(...calls.map((c) => c.space))

/** The earlier call with the same n, if there is one. */
export const earlierCall = (calls: Call[], call: Call) => calls.find((c) => c.n === call.n && c.time < call.time)

/** The first time fib(n) is called again. */
export function firstRepeatOf(calls: Call[], n: number): Call {
  const repeat = calls.filter((c) => c.n === n)[1]
  if (!repeat) throw new Error(`fib(${n}) is never repeated`)
  return repeat
}

/** One row per call as Python reports it: n, open calls, saved answers, index of the call that made it (-1 for the first). */
export type PythonRow = [n: number, open: number, saved: number, parent: number]

/** Places each Python call in the same tree: fib(n-1) goes left, fib(n-2) goes right. */
export function fromPython(rows: PythonRow[]): Call[] {
  const taken = new Set<string>()
  const calls: Call[] = []
  rows.forEach(([n, open, saved, parent], i) => {
    const p = calls[parent]
    let path = p ? p.path + (n === p.n - 1 ? 'L' : n === p.n - 2 ? 'R' : `?${i}`) : ''
    if (taken.has(path)) path += `?${i}`
    taken.add(path)
    calls.push({ n, path, time: i + 1, open, saved, space: open + saved, value: NaN })
  })
  return calls
}
