// spec: RL-M3-05
import { DOES, linesOf, type Does, type ReadLine } from './rule'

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
    const { lines } = (await res.json()) as { lines?: { does?: unknown }[] }
    if (!res.ok || !Array.isArray(lines) || lines.length !== texts.length) return null
    const read = lines.map(({ does }, i) => ({ text: texts[i]!, does: does as Does[] }))
    if (!read.every((l) => Array.isArray(l.does) && l.does.length && l.does.every((d) => DOES.includes(d)))) return null
    before.set(key, read)
    return read
  } catch {
    return null
  }
}
