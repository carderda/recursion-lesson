// spec: RL-M2-02. Two wrong tries, or pressing "Stuck?", opens hint 1. After that the learner moves on by pressing.
import { useState } from 'react'
import type { Hints, Lit } from './questions'

export interface HintState {
  level: 0 | 1 | 2 | 3
  lit?: Lit
  next: () => void
  miss: () => void
}

export function useHints(hints: Hints): HintState {
  const [level, setLevel] = useState<0 | 1 | 2 | 3>(0)
  const [misses, setMisses] = useState(0)
  return {
    level,
    lit: level >= 2 ? hints.light.lit : undefined,
    next: () => setLevel((l) => Math.min(3, l + 1) as 0 | 1 | 2 | 3),
    miss: () => {
      setMisses(misses + 1)
      if (misses + 1 >= 2) setLevel((l) => (l === 0 ? 1 : l))
    },
  }
}
