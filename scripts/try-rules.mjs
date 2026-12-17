// spec: RL-M3-05. Tries real, messy rules on the real Claude: node scripts/try-rules.mjs https://the-site [other-rules.json]
// "fail" rules are wrong on purpose. If one passes, Claude filled in or fixed a step, and the prompt needs work.
import fs from 'node:fs'
import { createServer } from 'vite'

const site = process.argv[2]
if (!site) throw new Error('usage: node scripts/try-rules.mjs <site url>')
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { judgeRule, readingOf } = await vite.ssrLoadModule('/src/rule/rule.ts')
let [fixed, strict, lost] = [0, 0, 0]
for (const [want, text] of JSON.parse(fs.readFileSync(process.argv[3] ?? new URL('rules.json', import.meta.url), 'utf8'))) {
  const started = Date.now()
  const res = await fetch(new URL('/api/rule', site), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) })
  const took = `${((Date.now() - started) / 1000).toFixed(1)}s`
  if (!res.ok) {
    lost++
    console.log(`?? ${res.status} ${took}\n${text}\n`)
  } else {
    const { lines } = await res.json()
    const verdict = judgeRule(lines)
    const ok = verdict.pass === (want === 'pass')
    if (!ok) want === 'fail' ? fixed++ : strict++
    console.log(`${ok ? 'ok' : 'XX'} wanted ${want} ${took}${verdict.pass ? '' : `: ${verdict.message}`}`)
    for (const l of lines) console.log(`     ${l.text}  ->  ${readingOf(l)}`)
  }
  await new Promise((r) => setTimeout(r, 6500)) // the site allows 10 a minute
}
console.log(`\nwrong rules that passed: ${fixed}, good rules turned away: ${strict}, no reading: ${lost}`)
await vite.close()
process.exit(fixed || lost ? 1 : 0)
