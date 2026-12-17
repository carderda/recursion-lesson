import type { ReactNode } from 'react'
import { CallTree } from '../components/CallTree'
import { runFib } from '../engine/trace'
import { seenQuestion } from '../lesson/questions'

const calls = runFib(5, false)
const { repeat, first } = seenQuestion()

/** Steps 3 and 4: the tree as step 2 left it, kept in view above a wide card. */
export const SmallTree = ({ children, lit = [] }: { children: ReactNode; lit?: string[] }) => (
  <CallTree
    compact
    calls={calls}
    look={(c) => ({ tone: c.time <= repeat.time ? 'ink' : 'faint', halo: c.path === repeat.path, lit: lit.includes(c.path), label: c.path === first.path || c.path === repeat.path ? `call ${c.time}` : undefined })}
    card={{ under: 'R', row: 0, pinned: false, body: children }}
  />
)
