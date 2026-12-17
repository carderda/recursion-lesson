// @vitest-environment jsdom
import { cleanup, fireEvent, render, renderHook, act, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Ask } from '../components/Ask'
import { placeBlock } from '../components/Blocks'
import { CallTree } from '../components/CallTree'
import { ReplayGraph } from '../components/ReplayGraph'
import { useReplay } from '../components/useReplay'
import { fromPython, peakSpace, runFib } from '../engine/trace'
import { BLOCKS } from '../python/blocks'
import { PythonRunner } from '../python/runner'
import { closingLine } from '../steps/Step5Replay'
import { countQuestion, orderHints, ruleHints, seenQuestion, spaceQuestion, writeHints } from './questions'
import { stepFromHash } from './steps'
import { useHints } from './useHints'

afterEach(cleanup)
const standard = runFib(6, true)
const questions = { count: countQuestion(), seen: seenQuestion(), space: spaceQuestion(standard) }
const text = () => document.body.textContent ?? ''

function Harness({ q, onCorrect }: { q: ReturnType<typeof countQuestion>; onCorrect: () => void }) {
  return <Ask question={q} hints={useHints(q.hints)} onCorrect={onCorrect} />
}

describe('[RL-M2-01] steps', () => {
  it('[RL-M2-01] #step=n opens a step, anything else starts at 1', () => {
    expect(['#step=3', '#step=7', '#step=8', '#step=0', '', '#x'].map(stepFromHash)).toEqual([3, 7, 1, 1, 1, 1])
  })
})

describe('[RL-M2-02] hint ladder', () => {
  it('[RL-M2-02] two wrong tries open hint 1, then 2, then 3', () => {
    const { result } = renderHook(() => useHints(writeHints))
    act(() => result.current.miss())
    expect(result.current.level).toBe(0)
    act(() => result.current.miss())
    expect(result.current.level).toBe(1)
    act(() => result.current.next())
    expect(result.current.level).toBe(2)
    expect(result.current.lit).toEqual(writeHints.light.lit)
    act(() => result.current.next())
    act(() => result.current.next())
    expect(result.current.level).toBe(3)
  })
  it('[RL-M2-02] "Stuck?" opens hint 1 straight away', () => {
    render(<Harness q={questions.count} onCorrect={() => {}} />)
    fireEvent.click(screen.getByText('Stuck?'))
    expect(text()).toContain(questions.count.hints.ask)
  })
  it('[RL-M2-03] a wrong pick shows its message, the right one moves on', () => {
    const right = vi.fn()
    render(<Harness q={questions.count} onCorrect={right} />)
    fireEvent.click(screen.getByText('5'))
    expect(text()).toContain(questions.count.options[0]!.message)
    expect(right).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText(questions.count.correct))
    expect(right).toHaveBeenCalledOnce()
  })
})

describe('[RL-M5-03] puzzle checks', () => {
  it.each(Object.entries(questions))('[RL-M5-03] %s: one correct option, and every wrong one has its own message', (_, q) => {
    expect(q.options.filter((o) => o.id === q.correct)).toHaveLength(1)
    expect(new Set(q.options.map((o) => o.id)).size).toBe(q.options.length)
    const wrong = q.options.filter((o) => o.id !== q.correct).map((o) => o.message)
    expect(wrong.every(Boolean)).toBe(true)
    expect(new Set(wrong).size).toBe(wrong.length)
  })
  it.each([...Object.entries(questions).map(([k, q]) => [k, q.hints] as const), ['order', orderHints] as const, ['rule', ruleHints] as const, ['write', writeHints] as const])('[RL-M5-03] %s: the last hint doesn’t contain the answer', (_, h) => {
    const last = `${h.example}\n${h.exampleCode ?? ''}`.toLowerCase()
    expect(h.answer.length).toBeGreaterThan(0)
    for (const a of h.answer) expect(new RegExp(`(?<![\\w])${a.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w])`).test(last), a).toBe(false)
  })
  it('[RL-M5-03] the last block hint never quotes a block', () => {
    for (const b of Object.values(BLOCKS)) expect(orderHints.example).not.toContain(b.plain)
  })
  it('[RL-M5-03] no result of a run is typed into a screen or a question', () => {
    const files = import.meta.glob(['../steps/*.tsx', './questions.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>
    expect(Object.keys(files).length).toBeGreaterThan(7)
    const results = new Set([5, 6].flatMap((n) => [runFib(n, false).length, runFib(n, true).length]))
    for (const [file, source] of Object.entries(files)) {
      const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '').replace(/unit=\{\d+\}/g, '')
      expect(/(?:peak\w*|space|calls?|took)(?: at)? \d/i.exec(code)?.[0], file).toBeUndefined()
      for (const r of results) expect(new RegExp(`\\b${r}\\b`).test(code), `${r} in ${file}`).toBe(false)
    }
  })
  it('[RL-M5-03] the count options match the runs', () => {
    const t = runFib(5, false)
    expect(questions.count.correct).toBe(String(t.length))
    expect(questions.count.options.map((o) => Number(o.label))).toEqual([5, new Set(t.map((c) => c.n)).size, t.filter((c) => c.n < 2).length, t.length])
  })
})

describe('[RL-M4-02] [RL-M4-03] lines built from runs', () => {
  it('[RL-M4-02] standard run', () => {
    expect(closingLine(runFib(5, false), runFib(5, true))).toEqual({ time: '15 calls without a cache, 9 with it.', space: 'Space peaked at 5 both times.' })
  })
  it('[RL-M4-02] a different run shows its own numbers', () => {
    const other = fromPython([[5, 1, 0, -1], [4, 2, 4, 0]])
    expect(closingLine(runFib(5, false), other)).toEqual({ time: '15 calls without a cache, 2 with it.', space: 'Space peaked at 5 without it, and 6 with it.' })
  })
  it('[RL-M4-03] the right option follows the run', () => {
    expect(questions.space.correct).toBe('same')
    expect(peakSpace(standard)).toBe(peakSpace(runFib(6, false)))
    expect(spaceQuestion(fromPython([[6, 1, 9, -1]])).correct).toBe('higher')
    expect(spaceQuestion(fromPython([[6, 1, 0, -1]])).correct).toBe('lower')
  })
})

describe('[RL-M1-03] call tree', () => {
  it('[RL-M1-03] draws 15 calls and lights the current one', () => {
    const calls = runFib(5, false)
    const { container } = render(<CallTree calls={calls} look={(c) => ({ tone: 'ink', halo: c.time === 8 })} />)
    expect(container.querySelectorAll('[data-path]')).toHaveLength(15)
    expect([...container.querySelectorAll('[data-current]')].map((n) => n.getAttribute('data-path'))).toEqual(['LR'])
  })
})

describe('[RL-M4-01] replay graph', () => {
  const Graph = () => {
    const replay = useReplay(15)
    return <ReplayGraph without={runFib(5, false)} mine={runFib(5, true)} replay={replay} unit={11} />
  }
  it('[RL-M4-01] describes each call, and scrubbing moves both runs', () => {
    const { container } = render(<Graph />)
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain('Call 1 of 15')
    fireEvent.change(screen.getByRole('slider'), { target: { value: '12' } })
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('Call 12 of 15. Without cache: 12 calls, space 3. With cache: 9 calls, space 5.')
    expect(container.querySelectorAll('[data-run="without"] path, [data-run="mine"] path')).toHaveLength(4)
  })
  it('[RL-M4-01] plays to the end and stops', () => {
    vi.useFakeTimers()
    render(<Graph />)
    fireEvent.click(screen.getByText('Play'))
    for (let i = 0; i < 20; i++) act(() => void vi.advanceTimersByTime(500))
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain('Call 15 of 15')
    expect(screen.getByText('Play')).toBeTruthy()
    vi.useRealTimers()
  })
})

describe('[RL-M3-01] placing blocks', () => {
  it('[RL-M3-01] fills, swaps, and sends a replaced block back', () => {
    const one = placeBlock([null, null, null, null], 'save', 0)
    expect(one).toEqual(['save', null, null, null])
    expect(placeBlock(one, 'work', 0)).toEqual(['work', null, null, null])
    expect(placeBlock(['save', 'work', null, null], 'work', 0)).toEqual(['work', 'save', null, null])
  })
})

describe('[RL-M3-03] runner', () => {
  const fake = () => ({ postMessage: vi.fn(), terminate: vi.fn(), onmessage: null as never, onerror: null as never })
  it('[RL-M3-03] stops an endless program after 2 seconds and starts a fresh Python', async () => {
    vi.useFakeTimers()
    const made: ReturnType<typeof fake>[] = []
    const py = new PythonRunner(() => (made.push(fake()), made.at(-1)!) as never)
    ;(made[0] as any).onmessage({ data: { type: 'ready' } })
    const result = py.run('while True: pass')
    await vi.advanceTimersByTimeAsync(2000)
    expect(await result).toMatchObject({ pass: false, kind: 'timeout' })
    expect(made[0]!.terminate).toHaveBeenCalled()
    expect(made).toHaveLength(2)
    vi.useRealTimers()
  })
  it('[RL-M3-03] a download that never finishes doesn’t leave the learner waiting', async () => {
    vi.useFakeTimers()
    const py = new PythonRunner(() => fake() as never)
    const result = py.run('x')
    await vi.advanceTimersByTimeAsync(30_000)
    expect(await result).toMatchObject({ kind: 'not-loaded' })
    vi.useRealTimers()
  })
  it('[RL-M3-03] says so when Python can’t load, and tries again next time', async () => {
    const made: ReturnType<typeof fake>[] = []
    const py = new PythonRunner(() => (made.push(fake()), made.at(-1)!) as never)
    ;(made[0] as any).onmessage({ data: { type: 'not-loaded' } })
    expect(await py.run('x')).toMatchObject({ kind: 'not-loaded' })
    expect(made).toHaveLength(2)
  })
})
