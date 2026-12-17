// spec: RL-M5-01, RL-M3-05. The one place that calls Claude. Short, no retries, and the reply must fit a schema.
import Anthropic from '@anthropic-ai/sdk'

export const TIMEOUT = 8000

export type Create = (body: Anthropic.MessageCreateParamsNonStreaming, options: { timeout: number; maxRetries: number; signal: AbortSignal }) => Promise<Pick<Anthropic.Message, 'content' | 'stop_reason'>>

const callClaude: Create = (body, options) => new Anthropic().messages.create(body, options)

/** Asks Claude and returns the parsed reply. Throws on any failure, so each caller picks its own fallback. */
export async function ask(system: string, schema: Record<string, unknown>, content: string, create: Create = callClaude): Promise<Record<string, unknown>> {
  const message = await create(
    {
      model: 'claude-opus-5-5',
      max_tokens: 2000,
      system,
      output_config: { effort: 'low', format: { type: 'json_schema', schema } },
      messages: [{ role: 'user', content }],
    },
    { timeout: TIMEOUT, maxRetries: 0, signal: AbortSignal.timeout(TIMEOUT) },
  )
  if (message.stop_reason !== 'end_turn') throw new Error(`stopped: ${message.stop_reason}`)
  return JSON.parse(message.content.find((b) => b.type === 'text')?.text ?? '') as Record<string, unknown>
}

/** The kind of error only. Never the learner's words. */
export const logFailure = (what: string, e: unknown) =>
  console.error(`${what} fell back:`, e instanceof Anthropic.APIError ? `${e.name} ${e.status ?? ''}` : e instanceof Error ? e.name : 'unknown')

/** The text from a { text } POST, or the response to send back when there isn't one. */
export async function textFrom(req: Request): Promise<string | Response> {
  if (req.method !== 'POST') return new Response(null, { status: 405 })
  try {
    const text = ((await req.json()) as { text?: unknown } | null)?.text
    if (typeof text === 'string') return text.trimEnd()
  } catch {
    // not JSON
  }
  return new Response(null, { status: 400 })
}
