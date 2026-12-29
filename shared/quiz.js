export function shuffle(list, random = Math.random) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

// Ordering and matching questions never start out already in order, forward or backward.
const sorted = o => o.every((x, i) => x === i) || o.every((x, i) => x === o.length - 1 - i)
// How often a question with one short, clear answer is asked without its choices.
export const TYPED = .3
export function makeItem(q, random = Math.random) {
  if (q.typed && random() < TYPED) return { id: q.id, order: null, a: null, typed: true }
  const places = q.type === 'order' || q.type === 'match'
  if (q.type !== 'mc' && !places) return { id: q.id, order: null, a: null }
  let order = shuffle(q.options.map((_, i) => i))
  // Choices like "Sample 1, Sample 2" always stay in order, because "A. Sample 2" is confusing.
  if (q.inOrder) order.sort((a, b) => q.options[a].text.localeCompare(q.options[b].text, 'en', { numeric: true }))
  while (places && sorted(order)) order = shuffle(order)
  return { id: q.id, order, a: null }
}

/** The same question again, with the choices in a new order. In multiple choice, the right answer is never under the same letter as last time, unless the choices stay in order. */
export function retryItem(q, last) {
  if (q.type === 'order' || q.type === 'match') { let item; do item = makeItem(q); while (last.order && String(item.order) === String(last.order)); return item }
  const item = makeItem(q), at = order => order.findIndex(i => q.options[i].correct)
  while (!q.inOrder && item.order && last.order && at(item.order) === at(last.order)) item.order = shuffle(item.order)
  return item
}

/** Pick n questions. Ones the student has seen least come up first, with enough chance mixed in to vary. */
export function pickQuiz(pool, n, attempts = [], random = Math.random) {
  const seen = {}
  for (const t of attempts) seen[t.id] = (seen[t.id] || 0) + 1
  const ranked = pool.map(q => [q, (seen[q.id] || 0) + random() * 1.5]).sort((a, b) => a[1] - b[1])
  return shuffle(ranked.slice(0, n).map(r => r[0]), random).map(q => makeItem(q, random))
}

/**
 * Share n questions between parts of a quiz by weight, using whole numbers that always add up to n.
 * A part never gets more than its `max`, and what it can't take goes to the others. Earlier parts win ties.
 */
export function share(n, parts) {
  const got = parts.map(() => 0)
  let open = parts.map((p, i) => i).filter(i => parts[i].weight > 0 && parts[i].max > 0), left = Math.min(n, open.reduce((a, i) => a + parts[i].max, 0))
  // Fill any part whose share is more than it has, then share the rest again.
  for (;;) {
    const total = open.reduce((a, i) => a + parts[i].weight, 0), full = open.filter(i => left * parts[i].weight / total >= parts[i].max)
    if (!full.length) {
      const exact = open.map(i => [i, left * parts[i].weight / total])
      for (const [i, x] of exact) { got[i] = Math.floor(x + 1e-9); left -= got[i] }
      for (const [i] of exact.sort((a, b) => (b[1] - Math.floor(b[1] + 1e-9)) - (a[1] - Math.floor(a[1] + 1e-9))).slice(0, left)) got[i]++
      return got
    }
    for (const i of full) { got[i] = parts[i].max; left -= got[i] }
    open = open.filter(i => !full.includes(i))
  }
}

// How many questions from each chapter, and how many vocab words (V), go into the pool by default.
// Chapter 1 is a mini chapter, Chapter 2 gets a little more than the others, and vocab is about 15%.
export const POOL = { 1: 12, 2: 44, 3: 36, 4: 36, 5: 36, 6: 36, 7: 36, V: 42 }
const CHAPTERS = Object.keys(POOL).filter(k => k !== 'V'), inChapter = (list, c) => list.filter(x => String(x.ch) === c)

/** The most that each part of the pool can hold. */
export const poolLimits = ({ questions, words }) => ({ ...Object.fromEntries(CHAPTERS.map(c => [c, inChapter(questions, c).length])), V: words.length })

/** Only one chapter, with all of its questions and about 15% vocab. */
export const chapterPool = (c, bank) => { const n = poolLimits(bank)[c]; return { ...Object.fromEntries(Object.keys(POOL).map(k => [k, 0])), [c]: n, V: Math.round(n * 15 / 85) } }

/**
 * Work out a quiz of n questions from a pool. Each part of the quiz is in proportion to its part of the pool, so a short quiz stays balanced.
 * Vocab comes from the chapters that are in the pool, or from all of them when none are. `words` is how many of them there were to use.
 */
export function planPool(n, pool, bank, ties = CHAPTERS) {
  const none = CHAPTERS.every(c => !pool[c]), from = bank.words.filter(w => none || pool[w.ch]), words = Math.min(pool.V, from.length)
  const parts = ['V', ...ties], size = p => p === 'V' ? words : pool[p], counts = share(n, parts.map(p => ({ weight: size(p), max: size(p) })))
  return { size: parts.reduce((a, p) => a + size(p), 0), words, quiz: Object.fromEntries(parts.map((p, i) => [p, counts[i]])), from }
}

/** Pick the quiz. Every question in the bank can come up, because the ones in the pool are chosen again each time. */
export function pickFromPool({ quiz, from }, { questions }, attempts = [], random = Math.random) {
  const { V, ...chapters } = quiz, weight = c => inChapter(from, c).length, spread = share(V, CHAPTERS.map(c => ({ weight: weight(c), max: weight(c) })))
  const get = (list, n) => pickQuiz(list, n, attempts, random)
  return shuffle([...Object.entries(chapters).flatMap(([c, n]) => get(inChapter(questions, c), n)), ...CHAPTERS.flatMap((c, i) => get(inChapter(from, c), spread[i]))], random)
}

/**
 * A different question on the same skill. Ones about the same idea come first (`ideas` lists the ids that go together),
 * then the rest of the skill. Ones in `avoid` come back only when nothing else is left, oldest first.
 */
export function similar(questions, q, avoid = [], ideas = [], random = Math.random) {
  const idea = ideas.find(g => g.includes(q.id)) || [], same = shuffle(questions.filter(x => x.skill === q.skill && x.id !== q.id), random)
  if (!same.length) return null
  const rank = x => { const i = avoid.lastIndexOf(x.id); return i >= 0 ? i + 1 : idea.includes(x.id) ? -1 : 0 }
  return same.sort((a, b) => rank(a) - rank(b))[0]
}

/**
 * How a student is doing on each skill. A skill is a weak spot once a question on it is missed,
 * and stops being one after two right answers in a row. Answers up to `since`, when the student cleared their
 * weak spots, still count in the score but can't make a weak spot.
 */
export function skillStats(skills, questions, attempts, since = 0) {
  const skillOf = Object.fromEntries(questions.map(q => [q.id, q.skill]))
  const runs = {}
  // Practice during a quiz is saved before the quiz's own answers, so go by when each one was given.
  const when = t => t.when || t.t || 0
  for (const t of [...attempts].sort((a, b) => when(a) - when(b))) if (skillOf[t.id]) (runs[skillOf[t.id]] ||= []).push(t)
  return skills.map(s => {
    const all = runs[s.id] || [], r = all.filter(t => !since || when(t) > since).map(t => !!t.ok)
    const cleared = r.length >= 2 && r.at(-1) && r.at(-2)
    return { ...s, tries: all.length, right: all.filter(t => t.ok).length, weak: r.includes(false) && !cleared }
  })
}

/** The skills that stop being weak spots when `added` answers come in. */
export function clearedBy(skills, questions, attempts, added, since = 0) {
  const weak = list => skillStats(skills, questions, list, since).filter(s => s.weak).map(s => s.id), now = weak([...attempts, ...added])
  return weak(attempts).filter(id => !now.includes(id))
}

export const message = pct => pct === 100 ? 'Perfect Score!' : pct >= 80 ? 'Great Job!' : pct >= 60 ? 'Not Bad' : pct >= 40 ? 'Keep Practicing' : 'More Practice Needed'

/**
 * Put each redo of missed questions under the quiz it came from, oldest redo first.
 * A redo whose quiz is gone counts as a quiz of its own. Newest quizzes come first.
 */
export function withRedos(quizzes) {
  const all = Object.fromEntries(quizzes.filter(z => !z.of).map(z => [z.t, { ...z, redos: [] }])), alone = []
  for (const z of quizzes.filter(z => z.of).sort((a, b) => a.t - b.t)) all[z.of] ? all[z.of].redos.push(z) : alone.push({ ...z, redos: [] })
  return [...Object.values(all), ...alone].sort((a, b) => b.t - a.t)
}

/** The newest `n` quizzes, each with all of its redos. */
export const newest = (quizzes, n = 60) => withRedos(quizzes).slice(0, n).flatMap(({ redos, ...z }) => [z, ...redos]).sort((a, b) => b.t - a.t)

/** Where a quiz stands after its redos. `item` is the latest answer to each question, and `first` is set when that was a redo. */
export function standing({ items, redos = [] }) {
  const rows = items.map(first => {
    const item = redos.map(z => z.items.find(i => i.id === first.id)).filter(Boolean).at(-1)
    return item ? { item, first, state: item.ok ? 'fixed' : 'still' } : { item: first, state: first.ok ? 'right' : first.a === null ? 'skipped' : 'missed' }
  })
  const last = redos.at(-1)
  return { rows, before: items.filter(i => i.ok).length, now: rows.filter(r => r.item.ok).length, fixed: last ? last.items.filter(i => i.ok).length : 0, tried: last ? last.items.length : 0 }
}
