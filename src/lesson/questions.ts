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

const list = (xs: (string | number)[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)

export function countQuestion(): Question {
  const calls = runFib(5, false)
  const total = calls.length
  const different = new Set(calls.map((c) => c.n)).size
  const bottom = calls.filter((c) => c.n < 2).length
  const small = runFib(3, false)
  return {
    prompt: 'To get fib(5), how many calls will run in total, counting this one?',
    correct: String(total),
    options: [
      { id: '5', label: '5', message: 'That’s the number passed in. Each call from fib(2) up also makes two calls of its own.' },
      { id: String(different), label: String(different), message: `There are ${different} different calls, fib(0) to fib(5). Some of them run more than once.` },
      { id: String(bottom), label: String(bottom), message: `That’s how many calls reach fib(1) or fib(0), at the bottom. The ones above them count too.` },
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
  const nudge = 'Easy to miss, it’s on a different branch. Look along the calls that have already run.'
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
    after: `Call ${first.time} worked it out and got ${first.value}. Now call ${repeat.time} is about to do all of it again. fib(2) has repeated too, at calls ${list(twos)}.`,
  }
}

const { first: early, repeat: late } = seenQuestion()
export const ruleHints: Hints = {
  ask: 'When fib(3) is called the second time, what would you like it to do? What must the first fib(3) have done for that to work?',
  light: { text: `These two calls want the same answer. What could call ${early.time} leave behind for call ${late.time}?`, lit: { calls: [early.path, late.path] } },
  example: 'Think of a phone number you need. You look in your contacts. It isn’t there, so you ask a friend, add it to your contacts, and then call.',
  answer: ['fib(n)', 'the cache', 'return', 'answer'],
}

export const orderHints: Hints = {
  ask: 'Read your blocks top to bottom. If the answer was saved earlier, what should happen first? And what has to be done before fib returns?',
  light: { text: 'Start with this slot. Which block could save you from doing the rest?', lit: { slot: 0 } },
  example: 'Think of a phone number you need. You look in your contacts. It isn’t there, so you ask a friend, add it to your contacts, and then call.',
  answer: ['fib(n)', 'the cache', 'return', 'answer'],
}

export const writeHints: Hints = {
  ask: 'Take your rule one step at a time. Which steps read from the cache, and which one writes to it?',
  light: { text: 'The cache is a dictionary. “n in cache” asks if n is there, and cache[n] reads or sets its answer.', lit: { cache: true } },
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
    prompt: 'Now fib(6). With your cache, will space peak lower, the same, or higher than without?',
    correct: b < a ? 'lower' : b > a ? 'higher' : 'same',
    options: [
      { id: 'lower', label: 'Lower', message: 'The cache saves calls, but not memory. The first trip down to fib(1) still opens every call on the way.' },
      { id: 'same', label: 'The same', message: 'Close. Your code keeps answers at slightly different moments, so count open calls plus saved answers for your run.' },
      { id: 'higher', label: 'Higher', message: 'Saved answers do take space. But look at when they’re saved: the calls that made them have finished by then.' },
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
