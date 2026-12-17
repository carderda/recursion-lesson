import { readdirSync } from 'node:fs'
import { expect, it } from 'vitest'

// Netlify deploys every file in this folder as a function, and refuses names with a dot in them.
it('[RL-M5-06] every file in netlify/functions is a function Netlify will deploy', async () => {
  const files = readdirSync('netlify/functions')
  expect(files.length).toBeGreaterThan(0)
  for (const file of files) {
    expect(file).toMatch(/^[\w-]+\.ts$/)
    expect((await import(`./functions/${file.slice(0, -3)}.ts`)).default, file).toBeTypeOf('function')
  }
})
