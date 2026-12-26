import { elements } from './elements.js'

// Grades answers everywhere on the site, so a score is always worked out the same way.
export const normalize = s => String(s ?? '').normalize('NFKD').toLowerCase().replace(/[^a-z]/g, '')

// Number of single-letter edits (including swapped neighbours) between two words.
export function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
    }
  return d[a.length][b.length]
}

/**
 * Grade a typed vocab answer. Capitals, spaces and plurals don't matter, and small typos are forgiven
 * unless the typed word is at least as close to a different real term (immigration / emigration).
 */
export function gradeTyped(q, input, terms = []) {
  const typed = normalize(input)
  if (!typed) return { ok: false }
  const answers = q.answers.map(normalize)
  const same = w => w === typed || w + 's' === typed || w === typed + 's'
  if (answers.some(same)) return { ok: true }
  const others = [...q.confused.map(c => c.term), ...terms].map(normalize).filter(t => t && !answers.some(a => a === t || a + 's' === t || a === t + 's'))
  if (others.some(same)) return { ok: false }
  let best = null
  for (const a of answers) { const d = distance(typed, a); if (!best || d < best.d) best = { a, d } }
  const allowed = best.a.length >= 9 ? 2 : best.a.length >= 5 ? 1 : 0
  if (best.d > allowed) return { ok: false }
  for (const t of others) {
    const d = distance(typed, t)
    if (d < best.d) return { ok: false }
    if (d === best.d && !(typed[0] === best.a[0] && typed[0] !== t[0])) return { ok: false }
  }
  return { ok: true, typo: true }
}

// How many of the smaller unit are in each one, so 0.25 kJ counts the same as 250 J.
const UNITS = { j: 1, kj: 1e3, mj: 1e6, ppb: 1, ppm: 1e3 }
const NUMBERS = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ')

/** Reads "about 2,400", "2+", "4.2 x 10^5 J" or "five". Without a unit, the number is in `unit`. */
export function readNumber(s, unit) {
  const t = String(s ?? '').normalize('NFKC').toLowerCase().replace(/[−–]/g, '-').replace(/×/g, 'x').replace(/[,\s]/g, '').replace(/^(about|around|approximately|day|=|~|≈)+/, '')
  const w = NUMBERS.indexOf(t.match(/^[a-z]+/)?.[0]), m = /^([+-]?)(\d+\.?\d*|\.\d+)(?:[x*]10\^?(\d+))?([+-]?)([^\d]*)$/.exec(w > 0 || t === 'zero' ? t.replace(/^[a-z]+/, w) : t)
  if (!m) return null
  const [, before, digits, power, after, rest] = m, given = UNITS[rest.replace(/joules?$/, 'j').replace(/^kiloj$/, 'kj').replace(/^megaj$/, 'mj')]
  return (before === '-' || after === '-' ? -1 : 1) * digits * 10 ** (power || 0) * (unit && given ? given / UNITS[unit.toLowerCase()] : 1)
}

/** The element a student means by a name, a symbol, or both, such as "Phosphorus (P)". */
export function readElement(s) {
  const t = normalize(String(s ?? '').replace(/(\w{3,})\s*\(.*\)/, '$1')), name = { aluminium: 'aluminum', sulphur: 'sulfur', caesium: 'cesium' }[t] || t
  const exact = elements.find(e => e.symbol.toLowerCase() === t || normalize(e.name) === name)
  if (exact || t.length < 5) return exact ? { e: exact } : null
  const near = elements.map(e => ({ e, d: distance(name, normalize(e.name)) })).sort((a, b) => a.d - b.d)
  return near[0].d <= (near[0].e.name.length >= 9 ? 2 : 1) && near[0].d < near[1].d ? { e: near[0].e, typo: true } : null
}

// "The hydrosphere" and "density-independent factor" are graded as "hydrosphere" and "density-independent".
const bare = s => String(s ?? '').trim().replace(/^(an?|the)\s+/i, '').replace(/\s+((limiting )?factors?|biome|distribution|rate)$/i, '')
/**
 * Grade a multiple choice question that was shown without its choices.
 * `choice` is the wrong option that matches what the student typed, if there is one.
 */
export function gradeShort(q, input, terms = []) {
  const { as, unit, near = 0, answers } = q.typed, right = q.options.findIndex(o => o.correct)
  let ok, typo, same
  if (as === 'number') {
    const x = readNumber(input, unit), close = (o, by) => { const y = readNumber(o.text, unit); return x !== null && y !== null && Math.abs(x - y) <= by + Math.abs(y) * 1e-9 }
    ok = close(q.options[right], near); same = o => close(o, 0)
  } else if (as === 'element') {
    const got = readElement(input)
    same = o => !!got && readElement(o.text).e === got.e
    ok = same(q.options[right]); typo = ok && got.typo
  } else {
    // A choice such as "Boreal forest/taiga" can be typed either way.
    const ways = o => [o.text, ...(o.text.includes('/') ? o.text.split('/') : [])].map(bare), wrong = q.options.filter(o => !o.correct).flatMap(ways).map(term => ({ term }));
    ({ ok, typo } = gradeTyped({ answers: answers.map(bare), confused: wrong }, bare(input), terms))
    const exact = wrong.some(w => normalize(w.term) === normalize(bare(input)))
    same = o => exact ? ways(o).some(t => normalize(t) === normalize(bare(input))) : gradeTyped({ answers: ways(o), confused: [] }, bare(input)).ok
  }
  const choice = ok ? right : q.options.findIndex((o, i) => i !== right && same(o))
  return { ok, typo: !!typo, choice: choice < 0 ? null : choice }
}

/** `a` is the index of the chosen option for multiple choice, the typed text for vocab and for
 * multiple choice shown without its choices, or the list of options in order. */
export function grade(q, a, terms) {
  if (a === null || a === undefined || a === '') return { ok: false }
  // Ordering and matching questions list their options in the right order. Every place has to be right.
  if (q.type === 'order' || q.type === 'match') return { ok: Array.isArray(a) && a.length === q.options.length && a.every((x, i) => x === i) }
  if (q.type === 'mc' && typeof a === 'string') return gradeShort(q, a, terms)
  return q.type === 'mc' ? { ok: !!q.options[a]?.correct } : gradeTyped(q, a, terms)
}
