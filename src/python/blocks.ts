// spec: RL-M3-01, RL-M3-02. The four pieces of the cache rule, and the check on their order.

export type BlockId = 'check' | 'work' | 'save' | 'return'
export type View = 'plain' | 'python'

export const BLOCKS: Record<BlockId, Record<View, string>> = {
  check: { plain: 'If fib(n) is in the cache, return it', python: 'if n in cache: return cache[n]' },
  work: { plain: 'Work out fib(n-1) + fib(n-2)', python: 'answer = fib(n-1) + fib(n-2)' },
  save: { plain: 'Save the answer in the cache', python: 'cache[n] = answer' },
  return: { plain: 'Return the answer', python: 'return answer' },
}

/** The order the blocks start in, on purpose not a working one. */
export const TRAY: BlockId[] = ['save', 'return', 'check', 'work']

export type OrderProblem = 'late-check' | 'save-early' | 'return-early' | 'return-before-save'

export const ORDER_MESSAGES: Record<OrderProblem, string> = {
  'late-check': 'This looks in the cache after the work is already done.',
  'save-early': 'This saves before there’s an answer.',
  'return-early': 'This returns before there’s an answer.',
  'return-before-save': 'fib stops when it returns, so the answer never gets saved.',
}

/** Reads the blocks top to bottom, the way Python would, and stops at the first problem. null means the order works. */
export function checkOrder(order: BlockId[]): OrderProblem | null {
  const done = new Set<BlockId>()
  for (const block of order) {
    if (block === 'work' && !done.has('check')) return 'late-check'
    if (block === 'save' && !done.has('work')) return 'save-early'
    if (block === 'return' && !done.has('work')) return 'return-early'
    if (block === 'return' && !done.has('save')) return 'return-before-save'
    done.add(block)
  }
  return null
}

export const toPython = (order: BlockId[]) => order.map((b) => BLOCKS[b].python).join('\n')
