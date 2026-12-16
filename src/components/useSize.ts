import { useLayoutEffect, useRef, useState } from 'react'

/** Follows the size of an element, so drawings can fit the space they get. */
export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const read = () => {
    const el = ref.current
    if (el) setSize((s) => (s.w === el.offsetWidth && s.h === el.offsetHeight ? s : { w: el.offsetWidth, h: el.offsetHeight }))
  }
  useLayoutEffect(read) // before every paint, so nothing is drawn at an old size
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(read)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  return [ref, size] as const
}
