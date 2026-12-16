// spec: RL-M4-01
import { useEffect, useState } from 'react'

const TICK = 480

/** Moves through calls 1 to last, by itself or by hand. */
export function useReplay(last: number, start = 1) {
  const [at, setAt] = useState(start)
  const [playing, setPlaying] = useState(false)
  const done = at >= last
  useEffect(() => {
    if (!playing) return
    if (done) return setPlaying(false)
    const t = setTimeout(() => setAt((x) => x + 1), TICK)
    return () => clearTimeout(t)
  }, [playing, at, done])
  return {
    at,
    playing,
    done,
    seek: (n: number) => {
      setPlaying(false)
      setAt(Math.max(1, Math.min(last, n)))
    },
    toggle: () => {
      if (!playing && done) setAt(1)
      setPlaying(!playing)
    },
  }
}
export type Replay = ReturnType<typeof useReplay>
