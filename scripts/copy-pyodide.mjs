// spec: RL-M3-03. Python is served from our own site, at the version pinned in package-lock.json.
import { copyFileSync, mkdirSync } from 'node:fs'
const from = new URL('../node_modules/pyodide/', import.meta.url)
const to = new URL('../public/pyodide/', import.meta.url)
mkdirSync(to, { recursive: true })
for (const f of ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'])
  copyFileSync(new URL(f, from), new URL(f, to))
