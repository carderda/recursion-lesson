// spec: RL-M3-03. Runs the learner's Python away from the page, so a slow program can't freeze it.
import type { PyodideAPI } from 'pyodide'
import harness from './harness.py?raw'
import { SKELETON } from './judge'

export type FromWorker = { type: 'ready' } | { type: 'not-loaded' } | { type: 'report'; id: number; json: string } | { type: 'crashed'; id: number }

const say = (m: FromWorker) => postMessage(m)
const home = new URL('/pyodide/', self.location.origin).href

const loading = (async () => {
  const { loadPyodide } = (await import(/* @vite-ignore */ `${home}pyodide.mjs`)) as { loadPyodide: (o: { indexURL: string }) => Promise<PyodideAPI> }
  const py = await loadPyodide({ indexURL: home })
  py.runPython(harness)
  return py
})()
loading.then(
  () => say({ type: 'ready' }),
  () => say({ type: 'not-loaded' }),
)

self.onmessage = async ({ data }: MessageEvent<{ id: number; source: string }>) => {
  const py = await loading
  try {
    say({ type: 'report', id: data.id, json: py.globals.get('run_lesson')(data.source, SKELETON.length) })
  } catch {
    say({ type: 'crashed', id: data.id })
  }
}
