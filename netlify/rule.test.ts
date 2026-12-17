import Anthropic from '@anthropic-ai/sdk'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readRule } from '../src/rule/client'
import { config, handle } from './functions/rule'

const post = (text: unknown) => new Request('http://x/api/rule', { method: 'POST', body: JSON.stringify({ text }) })
const says = (reply: unknown) => vi.fn(async () => ({ stop_reason: 'end_turn' as const, content: [{ type: 'text', text: JSON.stringify(reply) }] as Anthropic.ContentBlock[] }))
const labels = (...does: string[][]) => ({ lines: does.map((d, i) => ({ line: i + 1, steps: d.map((x) => ({ when: 'always', do: x })) })) })

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}))
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('[RL-M3-05] reading the learner’s rule', () => {
  it('[RL-M3-05] gives back their own lines with Claude’s labels, untouched', async () => {
    const r = await handle(post('if i did it already use that\n\n  add the two before it '), says(labels(['return'], ['work'])))
    expect(await r.json()).toEqual({ lines: [{ text: 'if i did it already use that', steps: [{ when: 'always', do: 'return' }] }, { text: '  add the two before it', steps: [{ when: 'always', do: 'work' }] }] })
  })
  it('[RL-M3-05] a missing, extra, reordered or unknown line is a failure, never patched up', async () => {
    for (const bad of [labels(['return']), labels(['return'], ['work'], ['save']), { lines: labels(['return'], ['work']).lines.reverse() }, labels(['return'], ['fix']), labels(['return'], []), { lines: [{ line: 1, steps: [{ when: 'later', do: 'work' }] }, { line: 2, steps: [{ when: 'always', do: 'work' }] }] }, {}])
      expect((await handle(post('a\nb'), says(bad))).status, JSON.stringify(bad)).toBe(503)
  })
  it('[RL-M3-05] errors and refusals are a 503, and the learner’s words are never logged', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    for (const create of [vi.fn(async () => Promise.reject(new Anthropic.APIConnectionTimeoutError())), vi.fn(async () => ({ stop_reason: 'refusal' as const, content: [] }))])
      expect((await handle(post('my secret rule'), create)).status).toBe(503)
    expect(JSON.stringify(log.mock.calls)).not.toContain('secret')
  })
  it('[RL-M3-05] empty, long and malformed rules never reach Claude', async () => {
    const create = says(labels(['return']))
    for (const text of ['', ' \n ', 'x'.repeat(601), Array(9).fill('a').join('\n'), 5]) expect((await handle(post(text), create)).status).toBe(400)
    expect((await handle(new Request('http://x/api/rule'), create)).status).toBe(405)
    expect(create).not.toHaveBeenCalled()
    expect(config.rateLimit.windowLimit).toBe(10)
  })
  it('[RL-M3-05] the page gets null when it can’t be read, and asks only once for the same rule', async () => {
    for (const res of [() => Promise.reject(new Error('offline')), async () => new Response(null, { status: 429 }), async () => new Response('<html>'), async () => Response.json(labels(['fix']))]) {
      vi.stubGlobal('fetch', vi.fn(res))
      expect(await readRule('one line')).toBeNull()
    }
    const fetch = vi.fn(async () => Response.json(labels(['work'])))
    vi.stubGlobal('fetch', fetch)
    expect(await readRule('one line')).toEqual([{ text: 'one line', steps: [{ when: 'always', do: 'work' }] }])
    expect(await readRule('one line \n')).toEqual([{ text: 'one line', steps: [{ when: 'always', do: 'work' }] }])
    expect(fetch).toHaveBeenCalledOnce()
  })
})
