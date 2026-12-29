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

export const WATER = 6
/**
 * How a plant is doing after some moves. A wrong letter costs 1 water and a hint costs 2.
 * Every 4 right letters in a row give 1 water back. `moves` are { c, hint }.
 */
export function tend(need, moves) {
  let water = WATER, run = 0, perfect = true, gift = false
  const got = new Set()
  for (const { c, hint } of moves) {
    gift = false
    if (hint) { water -= 2; run = 0; perfect = false; got.add(c) } else if (need.includes(c)) { got.add(c); if (++run % 4 === 0 && water < WATER) { water++; gift = true } } else { water--; run = 0; perfect = false }
  }
  const won = need.every(c => got.has(c))
  return { water: Math.max(0, water), run, perfect, gift, got, won, over: won || water <= 0 }
}

/** The speed round pays more for a streak: double from 5 in a row and triple from 10. */
export const times = streak => streak >= 10 ? 3 : streak >= 5 ? 2 : 1
export const points = log => { let streak = 0, sum = 0; for (const { ok } of log) { streak = ok ? streak + 1 : 0; if (ok) sum += 10 * times(streak) } return sum }
