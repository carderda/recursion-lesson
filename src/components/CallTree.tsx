// spec: RL-M1-03. Draws the call tree and pins the question card under the call it asks about.
import type { ReactNode } from 'react'
import type { Call } from '../engine/trace'
import { useSize } from './useSize'

/** How one call looks right now. */
export interface Look {
  hidden?: boolean
  /** faint: not yet run. grey: run only without a cache. ink: run. */
  tone: 'faint' | 'grey' | 'ink'
  /** The call being drawn right now: grey halo without a cache, black fill with one. */
  halo?: boolean
  fill?: boolean
  /** Part of the chain of open calls. */
  open?: boolean
  /** Lit up by a hint. */
  lit?: boolean
  /** "call 3", shown on the two matching calls. */
  label?: string
  badge?: boolean
}

interface Props {
  calls: Call[]
  look: (call: Call) => Look
  /** Where the card goes: under this call, below this row of the tree. */
  card?: { under: string; row: number; pinned: boolean; body: ReactNode }
  /** Small tree on top, with a wide card underneath (blocks, editor, writing). */
  compact?: boolean
  /** Gives calls a click, and says which ones have it. */
  onOpen?: (path: string) => void
  canOpen?: (call: Call) => boolean
}

const INK = '#14161a'
const GREY = '#858173'
const COLOR = { ink: INK, grey: GREY, faint: '#b5b1a1' }
const CARD = 396

/** Leaves spread evenly from left to right, every other call centred over its two children. */
export function placeCalls(calls: Call[]) {
  const at = new Map(calls.map((c) => [c.path, c]))
  const x = new Map<string, number>()
  let leaves = 0
  const place = (path: string): number => {
    const v = at.has(path + 'L') ? (place(path + 'L') + place(path + 'R')) / 2 : leaves++
    x.set(path, v)
    return v
  }
  place('')
  return { x, leaves, rows: Math.max(...calls.map((c) => c.path.length)) }
}

export function CallTree({ calls, look, card, compact, onOpen, canOpen }: Props) {
  const [region, size] = useSize<HTMLElement>()
  const [cardRef, cardSize] = useSize<HTMLDivElement>()
  const small = typeof innerWidth === 'number' && innerWidth <= 760
  const floating = card && !compact && !small
  const pad = small ? 16 : 24
  const W = Math.max(320, size.w - 2 * pad)
  const { x, leaves, rows } = placeCalls(calls)
  const sp = W / leaves
  const full = sp >= 62
  const h = compact ? 30 : small ? 30 : 36
  const w = full ? Math.min(72, sp - 8) : Math.min(30, sp - 5)
  const top = 32

  // The card sits below row `card.row`, so the rows above it share what's left of the height.
  let gap = compact ? 46 : small ? 58 : Math.min(84, (size.h - 58) / rows)
  if (floating && card.row > 0) gap = Math.max(46, Math.min(gap, 84, (size.h - top - 34 - cardSize.h - 16) / card.row))
  const X = (path: string) => ((x.get(path) ?? 0) + 0.5) * sp
  const Y = (path: string) => top + path.length * gap

  const looks = new Map(calls.map((c) => [c.path, look(c)]))
  const shown = calls.filter((c) => !looks.get(c.path)!.hidden)
  const shownRows = Math.max(...shown.map((c) => c.path.length))
  const treeH = top + (small ? shownRows : rows) * gap + h / 2 + 10
  const cardTop = card ? top + card.row * gap + (card.row ? 34 : 46) : 0
  // The pin leaves from the right half of the call, so it passes between the calls below it.
  const pinX = card ? X(card.under) + (card.row > 0 ? w * 0.42 : 0) : 0
  const cardLeft = Math.max(0, Math.min(W - CARD, (card ? X(card.under) : 0) - CARD / 2))
  const rowsNeed = top + rows * 46 + h / 2 + 8
  const minHeight = compact || small ? undefined : Math.max(rowsNeed, floating ? cardTop + cardSize.h + 16 : 0)

  return (
    <section ref={region} className={`tree${compact ? ' compact' : ''}`} style={{ minHeight }} aria-label="Call tree">
      <svg width={W} height={treeH} style={compact || small ? undefined : { position: 'absolute' }} role={onOpen ? 'group' : 'img'} aria-label={`Call tree, ${shown.length} calls shown`}>
        {card?.pinned && floating && <line x1={pinX} x2={pinX} y1={Y(card.under)} y2={cardTop} stroke={INK} strokeWidth={2} />}
        {shown.map((c) => {
          if (!c.path) return null
          const l = looks.get(c.path)!
          const up = c.path.slice(0, -1)
          const line = { x1: X(up), y1: Y(up), x2: X(c.path), y2: Y(c.path) }
          return (
            <g key={c.path}>
              <line {...line} stroke={l.tone === 'faint' ? '#dedac9' : COLOR[l.tone]} strokeWidth={l.tone === 'ink' ? 2 : 1.5} />
              {l.open && <line {...line} stroke={GREY} strokeWidth={8} />}
            </g>
          )
        })}
        {shown.map((c) => {
          const l = looks.get(c.path)!
          const [cx, cy] = [X(c.path), Y(c.path)]
          const box = (d: number, dx = 0) => ({ x: cx - w / 2 - d + dx, y: cy - h / 2 - d + dx, width: w + 2 * d, height: h + 2 * d })
          const opens = onOpen && canOpen?.(c)
          const strong = l.halo || l.fill || l.label || l.lit
          const name = `fib(${c.n})`
          const open = () => onOpen?.(c.path)
          return (
            <g
              key={c.path}
              data-path={c.path || 'root'}
              data-tone={l.tone}
              data-current={l.halo || l.fill ? 1 : undefined}
              data-lit={l.lit ? 1 : undefined}
              data-repeated={l.label ? 1 : undefined}
              className={opens ? 'node opens' : 'node'}
              {...(opens && {
                role: 'button',
                tabIndex: 0,
                'aria-label': `Open ${name}`,
                onClick: open,
                onKeyDown: (e: React.KeyboardEvent) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return
                  e.preventDefault()
                  open()
                },
              })}
            >
              {opens && <rect x={cx - Math.max(sp, 44) / 2} y={cy - 24} width={Math.max(sp, 44)} height={48} fill="transparent" />}
              {(l.halo || l.open) && <rect {...box(6)} fill={GREY} />}
              {l.lit && <rect {...box(2, 5)} fill={INK} />}
              <rect {...box(l.lit ? 2 : 0)} className="box" fill={l.fill ? INK : '#fff'} stroke={COLOR[l.lit ? 'ink' : l.tone]} strokeWidth={l.tone === 'ink' || l.lit ? 2 : 1.5} />
              <text x={cx} y={cy + 5} textAnchor="middle" fontSize={full ? (w < 60 ? 14 : 16) : 15} fontWeight={strong ? 700 : 400} style={{ fill: l.fill ? '#fff' : l.tone === 'ink' ? INK : '#66624f' }}>
                {full ? name : c.n}
              </text>
              {opens && (
                <text x={cx} y={cy + h / 2 + 15} textAnchor="middle" fontSize={14} fontWeight={700}>
                  +
                </text>
              )}
              {l.badge && (
                <>
                  <circle cx={cx + w / 2 + 4} cy={cy - h / 2 - 3} r={11} fill={INK} stroke="#fff" strokeWidth={2} />
                  <text x={cx + w / 2 + 4} y={cy - h / 2 + 2} textAnchor="middle" fontSize={14} fontWeight={700} style={{ fill: '#fff' }}>
                    ?
                  </text>
                </>
              )}
              {l.label && (
                <text x={small && c.path.endsWith('L') ? cx + 6 : cx} y={cy - h / 2 - (l.halo || l.open ? 11 : 8)} textAnchor={small && c.path.endsWith('L') ? 'end' : 'middle'} fontSize={13} fontWeight={700} paintOrder="stroke" stroke="#fff" strokeWidth={4}>
                  {l.label}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      {card && (
        <div ref={cardRef} className="card" style={floating ? { left: pad + cardLeft, top: cardTop, width: CARD } : undefined}>
          {card.body}
        </div>
      )}
    </section>
  )
}
