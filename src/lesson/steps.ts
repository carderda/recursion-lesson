// spec: RL-M2-01
export const STEPS = 7

/** #step=3 opens that step directly, for tests. Anything else starts at 1. */
export function stepFromHash(hash: string): number {
  const n = Number(/^#step=(\d+)$/.exec(hash)?.[1])
  return n >= 1 && n <= STEPS ? n : 1
}
