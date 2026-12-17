// spec: RL-M2-02, RL-M2-03, RL-M2-04, RL-M4-03. All questions, messages and hints, in one place.
// Numbers are always taken from a run, never typed in.
import { earlierCall, firstRepeatOf, peakSpace, runFib, type Call } from '../engine/trace'

/** What hint 2 lights up: calls in the tree, lines of the code strip, or a slot in the block list. */
export interface Lit {
  calls?: string[]
  code?: number
  slot?: number
  cache?: boolean
}
export interface Hints {
  ask: string
  light: { text: string; lit: Lit }
  example: string
  exampleCode?: string
  /** What the last hint must not give away. Checked by a test. */
  answer: string[]
}
export interface Option {
  id: string
  label: string
  /** Shown when this option is picked and it isn't the right one. */
  message: string
}
export interface Question {
  prompt: string
  options: Option[]
  correct: string
  hints: Hints
}

export function countQuestion(): Question {
  const calls = runFib(5, false)
  const total = calls.length
  const different = new Set(calls.map((c) => c.n)).size
  const bottom = calls.filter((c) => c.n < 2).length
  const small = runFib(3, false)
  return {
    prompt: 'How many calls does fib(5) take, counting itself?',
    correct: String(total),
    options: [
      { id: '5', label: '5', message: 'That’s the number passed in. Calls make more calls.' },
      { id: String(different), label: String(different), message: `There are ${different} different calls, but some run more than once.` },
      { id: String(bottom), label: String(bottom), message: `That’s only the bottom row. The calls above count too.` },
      { id: String(total), label: String(total), message: '' },
    ],
    hints: {
      ask: 'fib(5) calls fib(4) and fib(3). What does each of those do next?',
      light: { text: 'This line runs in every call from fib(2) up. How many new calls does it make each time?', lit: { code: 2 } },
      example: `Take fib(3). It calls fib(2) and fib(1), and that fib(2) calls fib(1) and fib(0). Counting fib(3) itself, that’s ${small.length} calls. Try the same for fib(4), then fib(5).`,
      answer: [String(total)],
    },
  }
}

export function seenQuestion(): Question & { repeat: Call; first: Call; after: string } {
  const calls = runFib(5, false)
  const repeat = firstRepeatOf(calls, 3)
  const first = earlierCall(calls, repeat)!
  const twos = calls.filter((c) => c.n === 2 && c.time < repeat.time).map((c) => c.time)
  const nudge = 'Easy to miss. Look at the other branch.'
  return {
    prompt: 'Have we seen fib(3) before?',
    correct: 'yes',
    options: [
      { id: 'yes', label: 'Yes, seen it', message: '' },
      { id: 'no', label: 'No, it’s new', message: nudge },
    ],
    hints: {
      ask: 'The left side of the tree ran first. Which calls are in it?',
      light: { text: 'These calls have already run. Read the number in each one.', lit: { calls: calls.filter((c) => c.path.startsWith('L') && c.n > 1).map((c) => c.path) } },
      example: `Look at fib(2). It ran at call ${twos[0]}, then again at call ${twos[1]} on another branch. So call ${twos[1]} was a repeated call. Check fib(3) the same way.`,
      answer: ['yes', `call ${first.time}`],
    },
    repeat,
    first,
    after: `Call ${first.time} got ${first.value}. Call ${repeat.time} is about to do it all again.`,
  }
}

const { first: early, repeat: late } = seenQuestion()
export const ruleHints: Hints = {
  ask: 'What should the second fib(3) do? What must the first one have done for that to work?',
  light: { text: `These two calls want the same answer. What could call ${early.time} leave behind for call ${late.time}?`, lit: { calls: [early.path, late.path] } },
  example: 'You need a phone number. It isn’t in your contacts, so you ask a friend, add it, and then call.',
  answer: ['fib(n)', 'the cache', 'return', 'answer'],
}

export const orderHints: Hints = {
  ask: 'If the answer was saved earlier, what should happen first? What must happen before fib returns?',
  light: { text: 'Start with this slot. Which block could save you from doing the rest?', lit: { slot: 0 } },
  example: 'You need a phone number. It isn’t in your contacts, so you ask a friend, add it, and then call.',
  answer: ['fib(n)', 'the cache', 'return', 'answer'],
}

export const writeHints: Hints = {
  ask: 'Which steps read from the cache, and which one writes to it?',
  light: { text: '“n in cache” asks if n is there. cache[n] reads or sets its answer.', lit: { cache: true } },
  example: 'Here’s the same rule for a different job, the length of a word:',
  exampleCode: 'if word in cache: return cache[word]\nsize = len(word)\ncache[word] = size\nreturn size',
  answer: ['if n in cache', 'cache[n] = answer', 'return answer', 'fib(n-1)'],
}

/** The right option comes from the learner's own run, so a different working solution still gets a true answer. */
export function spaceQuestion(mine: Call[]): Question {
  const without = runFib(6, false)
  const [a, b] = [peakSpace(without), peakSpace(mine)]
  const small = runFib(3, true)
  const deep = small.find((c) => c.space === peakSpace(small))!
  const later = small.find((c) => c.saved > 0)
  const deepest = without.find((c) => c.space === a)!
  return {
    prompt: 'For fib(6), how will your cache change peak space?',
    correct: b < a ? 'lower' : b > a ? 'higher' : 'same',
    options: [
      { id: 'lower', label: 'Lower', message: 'It saves calls, not memory. The first trip down still opens every call.' },
      { id: 'same', label: 'The same', message: 'Close. Count open calls plus saved answers for your run.' },
      { id: 'higher', label: 'Higher', message: 'Saved answers take space, but the calls that made them have finished by then.' },
    ],
    hints: {
      ask: 'When the deepest call is running, how many answers have been saved so far?',
      light: {
        text: 'All of these are open at once on the first trip down. No call has finished yet.',
        lit: { calls: Array.from({ length: deepest.path.length + 1 }, (_, i) => deepest.path.slice(0, i)) },
      },
      example: `Take fib(3) with a cache. At its deepest there are ${deep.open} open calls and ${deep.saved} saved answers.${later ? ` Later there are ${later.open} open and ${later.saved} saved.` : ''} Add up each moment, then try fib(6).`,
      answer: ['lower', 'the same', 'higher'],
    },
  }
}
