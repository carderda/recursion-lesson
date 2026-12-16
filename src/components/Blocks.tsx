// spec: RL-M3-01, RL-M3-02. Drag a block with a mouse, or tap a block then a slot (touch and keyboard).
import { useEffect, useRef, useState } from 'react'
import { BLOCKS, TRAY, type BlockId, type View } from '../python/blocks'

export type Slots = (BlockId | null)[]
export const EMPTY: Slots = [null, null, null, null]

/** Puts a block in a slot. If the slot is taken, the two swap, or the old one goes back to the tray. */
export function placeBlock(slots: Slots, block: BlockId, to: number): Slots {
  const from = slots.indexOf(block)
  const next = [...slots]
  if (from >= 0) next[from] = slots[to] ?? null
  next[to] = block
  return next
}

interface Props {
  slots: Slots
  view: View
  litSlot?: number
  locked: boolean
  onChange: (slots: Slots) => void
}

export function Blocks({ slots, view, litSlot, locked, onChange }: Props) {
  const [picked, setPicked] = useState<BlockId | null>(null)
  const [drag, setDrag] = useState<{ id: BlockId; dx: number; dy: number } | null>(null)
  const start = useRef<{ id: BlockId; x: number; y: number } | null>(null)
  const dragged = useRef(false)
  const root = useRef<HTMLDivElement>(null)
  const placed = useRef<BlockId | null>(null)

  // Keep keyboard focus on the block that was just placed.
  useEffect(() => {
    if (placed.current) root.current?.querySelector<HTMLElement>(`[data-block="${placed.current}"]`)?.focus()
    placed.current = null
  }, [slots])

  const put = (block: BlockId, to: number) => {
    placed.current = block
    onChange(placeBlock(slots, block, to))
    setPicked(null)
  }
  const tap = (block: BlockId, byKeyboard: boolean) => {
    if (dragged.current && !byKeyboard) return // the click that follows a drag
    const slot = slots.indexOf(block)
    if (picked && picked !== block && slot >= 0) put(picked, slot)
    else setPicked(picked === block ? null : block)
  }
  const drop = (e: React.PointerEvent) => {
    const id = start.current?.id
    start.current = null
    if (!id || !drag) return
    setDrag(null)
    setTimeout(() => (dragged.current = false))
    const under = document.elementsFromPoint(e.clientX, e.clientY).find((el) => el instanceof HTMLElement && el.dataset.slot) as HTMLElement | undefined
    if (under) put(id, Number(under.dataset.slot))
  }

  const block = (id: BlockId) => (
    <button
      key={id}
      type="button"
      className={`block${picked === id ? ' picked' : ''}${drag?.id === id ? ' dragging' : ''}`}
      aria-pressed={picked === id}
      data-block={id}
      disabled={locked}
      style={drag?.id === id ? { transform: `translate(${drag.dx}px,${drag.dy}px)` } : undefined}
      onClick={(e) => tap(id, e.detail === 0)}
      onPointerDown={(e) => {
        dragged.current = false
        if (e.pointerType === 'touch' || e.button !== 0) return
        start.current = { id, x: e.clientX, y: e.clientY }
        e.currentTarget.setPointerCapture?.(e.pointerId)
      }}
      onPointerMove={(e) => {
        const s = start.current
        if (!s) return
        const [dx, dy] = [e.clientX - s.x, e.clientY - s.y]
        if (!drag && Math.hypot(dx, dy) < 6) return
        dragged.current = true
        setPicked(null)
        setDrag({ id, dx, dy })
      }}
      onPointerUp={drop}
      onPointerCancel={() => {
        start.current = null
        setDrag(null)
      }}
    >
      {BLOCKS[id][view]}
    </button>
  )

  const tray = TRAY.filter((b) => !slots.includes(b))
  return (
    <div ref={root} className={`blocks ${view}`}>
      <div className="tray" aria-label="Blocks to place" role="group">
        {tray.map(block)}
        {!tray.length && !locked && <p className="quiet">All four are placed. You can still swap them.</p>}
      </div>
      <ol className="slots">
        {slots.map((id, i) => (
          <li key={i} data-slot={i} className={litSlot === i ? 'lit' : ''}>
            {id ? (
              block(id)
            ) : (
              <button type="button" className="slot" disabled={!picked || locked} aria-label={`Slot ${i + 1}, empty`} onClick={() => picked && put(picked, i)}>
                {picked ? 'Put it here' : ''}
              </button>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}
