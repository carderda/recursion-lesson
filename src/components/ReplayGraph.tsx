// spec: RL-M4-01. Time and space for two runs, in one plot. Thick grey: no cache. Thin black: the learner's run.
import { useId, type ReactNode } from 'react'
import type { Call } from '../engine/trace'
import type { Replay } from './useReplay'
import { useSize } from './useSize'

interface Props {
  without: Call[]
  mine: Call[]
  replay: Replay
  unit: number
  note?: ReactNode
  children?: ReactNode
}

const INK = '#14161a'
const GREY = '#858173'
const RIGHT = 22

export function ReplayGraph({ without, mine, replay, unit, note, children }: Props) {
  const [box, size] = useSize<HTMLDivElement>()
  const id = useId()
  const { at } = replay
  const last = without.length
  const W = Math.max(300, size.w)
  const small = W < 700
  const left = small ? 62 : 132
  const top = 16
  const base = top + last * unit
  const gx = (t: number) => left + ((t - 1) / (last - 1)) * (W - left - RIGHT)
  const gy = (v: number) => base - v * unit
  const a = without[at - 1]!
  const b = mine[Math.min(at, mine.length) - 1]!
  const path = (calls: Call[], k: 'time' | 'space') => calls.slice(0, at).map((c, i) => `${i ? 'L' : 'M'}${gx(c.time)} ${gy(c[k])}`).join('')
  const ticks = [1, 5, 10, 15, 20, 25].filter((t) => t <= last)
  const said = `Call ${at} of ${last}. Without cache: ${a.time} calls, space ${a.space}. With cache: ${b.time} calls, space ${b.space}.`

  const label = (call: Call, dx: number, y: number, text: string) => {
    const end = dx < 0 || gx(call.time) + dx + 66 > W
    return (
      <text x={gx(call.time) + (end ? -Math.abs(dx) : dx)} y={Math.min(y, base - 4)} fontSize={13} fontWeight={700} paintOrder="stroke" stroke="#f3f1e8" strokeWidth={4} textAnchor={end ? 'end' : 'start'}>
        {text}
      </text>
    )
  }
  const point = (e: React.PointerEvent<SVGSVGElement>) => {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left
    replay.seek(Math.round((x - gx(1)) / (gx(2) - gx(1))) + 1)
  }

  return (
    <section className="graph" aria-label="Replay">
      <div className="keys">
        <span>
          <b className="n" />
          without cache
        </span>
        <span>
          <b />
          with your cache
        </span>
        {note && <div className="note">{note}</div>}
      </div>
      <div ref={box}>
        <svg
          width={W}
          height={base + 20}
          role="img"
          aria-label={said}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture?.(e.pointerId)
            point(e)
          }}
          onPointerMove={(e) => e.buttons && point(e)}
        >
          {Array.from({ length: Math.floor(last / 5) + 1 }, (_, i) => i * 5).map((k) => (
            <g key={k}>
              <line x1={left} x2={W - RIGHT} y1={gy(k)} y2={gy(k)} stroke={k ? '#dedac9' : GREY} />
              <text x={left - 8} y={gy(k) + 4} textAnchor="end" fontSize={12} className="muted">
                {k}
              </text>
            </g>
          ))}
          <text x={0} y={top + 12} fontSize={14} fontWeight={700}>
            Time
          </text>
          <text x={0} y={base - 40} fontSize={14} fontWeight={700}>
            Space
          </text>
          {!small && (
            <>
              <text x={0} y={top + 29} fontSize={12} className="muted">
                calls so far
              </text>
              <text x={0} y={base - 23} fontSize={12} className="muted">
                open + saved
              </text>
            </>
          )}
          {ticks.map((t) => (
            <text key={t} x={gx(t)} y={base + 16} textAnchor="middle" fontSize={12} className="muted">
              {t === 1 ? 'call 1' : t}
            </text>
          ))}
          <line x1={gx(at)} x2={gx(at)} y1={top - 8} y2={base} stroke={INK} strokeDasharray="2 3" />
          {([['without', without, a, GREY, 8, 7], ['mine', mine, b, INK, 3, 4.5]] as const).map(([name, run, now, color, width, r]) => (
            <g key={name} data-run={name}>
              {(['time', 'space'] as const).map((k) => (
                <path key={k} d={path(run, k)} fill="none" stroke={color} strokeWidth={width} strokeLinejoin="round" strokeLinecap="round" />
              ))}
              {(['time', 'space'] as const).map((k) => (
                <circle key={k} cx={gx(now.time)} cy={gy(now[k])} r={r} fill={color} stroke="#fff" strokeWidth={color === INK ? 0 : 2} />
              ))}
            </g>
          ))}
          {label(a, at > 3 ? -12 : 12, gy(a.time) - 7, `time ${a.time}`)}
          {b.time !== a.time && label(b, 10, gy(b.time) + 17, `time ${b.time}`)}
          {(b.time !== a.time || b.space !== a.space) && label(b, 10, gy(b.space) - 6, `space ${b.space}`)}
          {label(a, 12, gy(a.space) + 17, `space ${a.space}`)}
        </svg>
      </div>
      {children}
      <div className="ctl">
        <button type="button" onClick={replay.toggle}>
          {replay.playing ? 'Pause' : 'Play'}
        </button>
        <input
          id={id}
          type="range"
          min={1}
          max={last}
          value={at}
          aria-label="Call number"
          aria-valuetext={`call ${at} of ${last}`}
          onChange={(e) => replay.seek(Number(e.target.value))}
          style={{ width: gx(last) - gx(1) + 18, marginRight: RIGHT - 9 }}
        />
      </div>
    </section>
  )
}
