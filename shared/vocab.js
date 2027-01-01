import { gradeTyped, normalize } from './grade.js'
import { shuffle } from './quiz.js'

/** Names a word in saved progress. The scientific method words were saved under S before there was a Chapter 1. */
export const keyOf = w => `${w.lesson === '1.1' ? 'S' : w.ch}/${w.term}`
/** The word as a student would write it: "Nucleus (of an atom)" is just "Nucleus". */
export const plain = w => w.term.replace(/\s*\(.*\)/, '')
export const letters = w => normalize(plain(w)).toUpperCase()
/** Whether a word is on the class vocab list, which covers Chapters 1 to 5. */
export const onList = w => !!w.list

// Other answers that are also right. The first two pairs mean nearly the same thing.
const ALSO = {
  'Autotroph': ['Primary producer', 'Producer'], 'Primary producer': ['Autotroph', 'Producer'], 'Heterotroph': ['Consumer'], 'Consumer': ['Heterotroph'],
  'Groups/Families': ['Groups', 'Family', 'Families'], 'Taiga': ['Boreal forest'], 'pH scale': ['pH'], 'Reactant': ['Chemical reactant'], 'Chemical bond': ['Bond'],
  'Control variable': ['Controlled variable', 'Constant'], 'Control group': ['Control'], 'Cellular respiration': ['Respiration'], 'Ecological succession': ['Succession'],
  'Density-dependent limiting factor': ['Density-dependent factor', 'Density-dependent'], 'Density-independent limiting factor': ['Density-independent factor', 'Density-independent'],
  'Competitive exclusion principle': ['Competitive exclusion'], 'Biological magnification': ['Biomagnification'], 'Ecological pyramid': ['Energy pyramid'], 'Niche': ['Ecological niche'],
  'Capillarity': ['Capillary action'], 'Monosaccharide': ['Simple sugar'], 'Dehydration synthesis': ['Condensation reaction', 'Condensation'], 'Biodiversity': ['Biological diversity'],
}
export const alsoRight = w => ALSO[w.term] || []
/** Pairs that class uses for the same thing, by the lowercase answer, so feedback can say that either one counts. */
export const PAIRS = { heterotroph: 'consumer', consumer: 'heterotroph', autotroph: 'producer', 'primary producer': 'autotroph' }

// Class uses these words for the same thing, so questions show both. Taiga and monosaccharide are left out, because their meanings already give the other word.
const BOTH = {
  'Heterotroph': 'Heterotroph/consumer', 'Consumer': 'Heterotroph/consumer', 'Autotroph': 'Autotroph/producer', 'Primary producer': 'Autotroph/producer', 'Biological magnification': 'Biological magnification/biomagnification',
  'Capillarity': 'Capillarity/capillary action', 'Dehydration synthesis': 'Dehydration synthesis/condensation reaction', 'Biodiversity': 'Biodiversity/biological diversity',
}
export const both = w => BOTH[w.term] || plain(w)
/** Two words in the bank that mean the same thing. A quiz never asks about both, because they would look like the same question. */
export const TWINS = { 'Consumer': 'Heterotroph', 'Primary producer': 'Autotroph' }
/** Keep the first of any two words that mean the same thing. */
export const noTwins = words => words.filter((w, i) => !words.slice(0, i).some(x => TWINS[x.term] === w.term || TWINS[w.term] === x.term))

/** Three wrong definitions, from the same lesson when it has enough words, then the same chapter. */
export function wrongChoices(w, words, random = Math.random) {
  const others = shuffle(words.filter(x => x.term !== w.term && !alsoRight(w).includes(x.term)), random)
  const near = x => x.lesson === w.lesson ? 0 : x.ch === w.ch ? 1 : 2
  return others.sort((a, b) => near(a) - near(b)).slice(0, 3)
}

/**
 * Pick n words and ask about two thirds of them by typing. Words marked as missed (0) come first,
 * then words not marked yet, then known ones (1), with enough chance mixed in to vary.
 */
export function pickVocab(pool, n, known, words, random = Math.random) {
  const rank = w => ({ 0: 0, 1: 2 })[known[keyOf(w)]] ?? 1
  const chosen = shuffle(noTwins(pool.map(w => [w, rank(w) + random() * 2.5]).sort((a, b) => a[1] - b[1]).map(x => x[0])).slice(0, n), random)
  const choice = new Set(shuffle(chosen.map((_, i) => i), random).slice(0, Math.round(n / 3)))
  return chosen.map((w, i) => ({ k: keyOf(w), options: choice.has(i) ? shuffle([w, ...wrongChoices(w, words, random)], random).map(keyOf) : null, a: null }))
}

/** `a` is the typed word, or the key of the chosen definition. */
export function gradeVocab(item, word, terms) {
  if (item.a === null || item.a === '') return { ok: false }
  return item.options ? { ok: item.a === item.k } : gradeTyped({ answers: [plain(word), ...alsoRight(word)], confused: [] }, item.a, terms)
}
