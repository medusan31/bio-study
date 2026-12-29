import { shuffle } from './quiz.js'
import { keyOf, noTwins, plain, wrongChoices } from './vocab.js'

/** Cards for the speed round. About half show a word with its own meaning, and the rest show another word's meaning. */
export function speedDeck(pool, words, random = Math.random) {
  const list = shuffle(noTwins(shuffle(pool, random)), random), yes = new Set(shuffle(list.map((_, i) => i), random).slice(0, Math.ceil(list.length / 2)))
  return list.map((w, i) => ({ k: keyOf(w), d: keyOf(yes.has(i) ? w : shuffle(wrongChoices(w, words, random), random)[0]) }))
}

const HARD = { Understand: 0, Apply: 1, Analyze: 2 }
/** Questions for the climb, all with choices, that get harder on the way up. A few spares are there for misses. */
export function climbList(questions, n, random = Math.random) {
  const picked = shuffle(questions.filter(q => q.type === 'mc'), random).slice(0, n)
  return picked.sort((a, b) => HARD[a.level] - HARD[b.level]).map(q => q.id)
}

/** A word as rows of letters to guess. Accents don't matter, and marks such as a slash are always shown. */
export const tiles = w => plain(w).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().split(/(?<=[ /-])/).map(part => [...part.trimEnd()])
export const isLetter = c => /[A-Z]/.test(c)
