// spec: RL-M5-01
import { fallback, type Feedback } from './ideas'

/** Asks the server. Whatever goes wrong, the learner still gets an answer. */
export async function askForFeedback(text: string): Promise<Feedback> {
  try {
    const res = await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(10_000),
    })
    const body = (await res.json()) as Partial<Feedback>
    if (res.ok && typeof body.message === 'string' && (body.by === 'claude' || body.by === 'word-check')) return body as Feedback
  } catch {
    // fall through
  }
  return fallback(text)
}
