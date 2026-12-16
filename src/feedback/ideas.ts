// spec: RL-M5-01. The three ideas we look for, the words we answer with, and a plain word check for when Claude can't be reached.
export const MAX_LENGTH = 400

export interface Ideas {
  repeated: boolean
  saved: boolean
  fewer: boolean
}

const NAMES: Record<keyof Ideas, string> = {
  repeated: 'the work that gets repeated',
  saved: 'the saved answers',
  fewer: 'what happens to the number of calls',
}
const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)

/** Two sentences at most. Names what's missing, never explains it. */
export function feedbackFor(ideas: Ideas): string {
  const keys = Object.keys(NAMES) as (keyof Ideas)[]
  const there = keys.filter((k) => ideas[k]).map((k) => NAMES[k])
  const missing = keys.filter((k) => !ideas[k]).map((k) => NAMES[k])
  if (!missing.length) return 'You’ve got all three parts: the repeated work, the saved answers, and the fewer calls that follow.'
  if (!there.length) return `A full answer has three parts: ${list(missing)}.`
  return `You’ve covered ${list(there)}. To finish it, add ${list(missing)}.`
}

export function wordCheck(text: string): Ideas {
  const t = text.toLowerCase()
  return {
    repeated: /\b(repeat\w*|again|twice|over and over|duplicat\w*|redo\w*|re-?(?:comput|calculat|work)\w*|same (?:call|work|answer|thing|value|calculation)s?|more than once|already (?:ran|run|worked|calculated|computed|seen|solved|done))\b/.test(t),
    saved: /\b(sav(?:ed|es|ing) (?:\w+ ){0,3}(?:answers?|results?|values?|it|them)|save (?:\w+ ){0,3}(?:answers?|results?|values?|it|them)|stor\w+|remember\w*|(?:keeps?|kept) (?:\w+ ){0,3}(?:answers?|results?|values?|track|it|them)|look(?:s|ed|ing)? (?:\w+ )?up|dictionary|written down)\b/.test(t),
    fewer: /\b(fewer|less|(?:only|just) (?:\S+ ){0,4}once|(?:skip|avoid|cut|reduc)\w*|(?:don.?t|doesn.?t|never|not have to|no need to) (?:\S+ ){0,4}(?:again|twice|repeat\w*|redo\w*|re-?(?:comput|calculat)\w*))\b/.test(t),
  }
}

export interface Feedback {
  message: string
  by: 'claude' | 'word-check'
}
export const fallback = (text: string): Feedback => ({ message: feedbackFor(wordCheck(text)), by: 'word-check' })
