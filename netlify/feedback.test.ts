import Anthropic from '@anthropic-ai/sdk'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { askForFeedback } from '../src/feedback/client'
import { feedbackFor, MAX_LENGTH, wordCheck, type Feedback } from '../src/feedback/ideas'
import { TIMEOUT } from './claude'
import { config, handle } from './functions/feedback'

const post = (body: unknown) => new Request('http://x/api/feedback', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) })
const says = (ideas: object) => vi.fn(async () => ({ stop_reason: 'end_turn' as const, content: [{ type: 'text', text: JSON.stringify(ideas) }] as Anthropic.ContentBlock[] }))
const read = async (r: Response) => (await r.json()) as Feedback
const GOOD = 'fib asks for the same answers again and again. The cache stores each one, so there are fewer calls.'

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}))
afterEach(() => vi.restoreAllMocks())

describe('[RL-M5-01] feedback function', () => {
  it('[RL-M5-01] good answer', async () => {
    const f = await read(await handle(post({ text: GOOD }), says({ repeated: true, saved: true, fewer: true })))
    expect(f).toEqual({ by: 'claude', message: expect.stringContaining('That’s it') })
  })
  it('[RL-M5-01] partial answer names what’s missing', async () => {
    const f = await read(await handle(post({ text: 'it stores answers' }), says({ repeated: false, saved: true, fewer: false })))
    expect(f.by).toBe('claude')
    expect(f.message).toBe('You’ve covered the saved answers. To finish it, add the work that gets repeated and what happens to the number of calls.')
  })
  it('[RL-M5-01] empty and too-long answers never reach Claude', async () => {
    const create = says({ repeated: true, saved: true, fewer: true })
    for (const text of ['', '   ', 'x'.repeat(MAX_LENGTH + 1)]) expect((await read(await handle(post({ text }), create))).by).toBe('word-check')
    expect((await handle(post('not json'), create)).status).toBe(400)
    expect((await handle(post('null'), create)).status).toBe(400)
    expect(create).not.toHaveBeenCalled()
  })
  it('[RL-M5-01] timeout, rate limit, refusal and odd replies all fall back', async () => {
    const fails = [
      vi.fn(async () => Promise.reject(new Anthropic.APIConnectionTimeoutError())),
      vi.fn(async () => Promise.reject(new Anthropic.RateLimitError(429, undefined, 'slow down', new Headers()))),
      vi.fn(async () => ({ stop_reason: 'refusal' as const, content: [] })),
      says({ repeated: 'yes' }),
    ]
    for (const create of fails) {
      const r = await handle(post({ text: GOOD }), create)
      expect(r.status).toBe(200)
      expect(await read(r)).toEqual({ by: 'word-check', message: expect.stringContaining('That’s it') })
    }
  })
  it('[RL-M5-01] one call, 8 seconds, no retries, and a per-visitor limit', async () => {
    const create = says({ repeated: true, saved: true, fewer: true })
    await handle(post({ text: GOOD }), create)
    expect(create).toHaveBeenCalledTimes(1)
    expect(create.mock.calls[0]).toMatchObject([{}, { timeout: 8000, maxRetries: 0 }])
    expect(TIMEOUT).toBe(8000)
    expect(config.rateLimit).toMatchObject({ windowLimit: 10, aggregateBy: expect.arrayContaining(['ip']) })
  })
  it('[RL-M5-01] the page uses the word check when the server is down or says too many', async () => {
    for (const res of [() => Promise.reject(new Error('offline')), async () => new Response('slow down', { status: 429 }), async () => new Response('<html>', { status: 200 })]) {
      vi.stubGlobal('fetch', vi.fn(res))
      expect((await askForFeedback(GOOD)).by).toBe('word-check')
    }
    vi.unstubAllGlobals()
  })
})

describe('[RL-M5-01] word check', () => {
  it.each([
    [GOOD, true, true, true],
    ['because it remembers what it already worked out so it only does it once', true, true, true],
    ['it saves the answer', false, true, false],
    ['it saves time', false, false, false],
    ['bananas', false, false, false],
    ['fib keeps doing the same work again', true, false, false],
    ['it keeps calling fib over and over', true, false, false],
    ['it keeps the answers', false, true, false],
    ['without a cache it works out the same thing again', true, false, false],
    ['so you dont calculate fib(3) twice', true, false, true],
  ])('[RL-M5-01] %s', (text, repeated, saved, fewer) => expect(wordCheck(text)).toEqual({ repeated, saved, fewer }))

  it('[RL-M5-01] feedback is never more than 2 sentences', () => {
    for (const repeated of [true, false])
      for (const saved of [true, false])
        for (const fewer of [true, false]) expect(feedbackFor({ repeated, saved, fewer }).match(/[.!?](\s|$)/g)!.length).toBeLessThanOrEqual(2)
  })
})
