// spec: RL-M3-05
import { areSteps, linesOf, type ReadLine } from './rule'

const before = new Map<string, ReadLine[]>()

/** Asks how each line reads. null when Claude can't be reached. The same rule always gets the same reading. */
export async function readRule(text: string): Promise<ReadLine[] | null> {
  const texts = linesOf(text)
  const key = texts.join('\n')
  const known = before.get(key)
  if (known) return known
  try {
    const res = await fetch('/api/rule', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: key }),
      signal: AbortSignal.timeout(10_000),
    })
    const { lines } = (await res.json()) as { lines?: { steps?: unknown }[] }
    if (!res.ok || !Array.isArray(lines) || lines.length !== texts.length) return null
    const read = lines.flatMap(({ steps }, i) => (areSteps(steps) ? [{ text: texts[i]!, steps }] : []))
    if (read.length !== texts.length) return null
    before.set(key, read)
    return read
  } catch {
    return null
  }
}
