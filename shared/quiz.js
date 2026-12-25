export function shuffle(list, random = Math.random) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

// Ordering questions never start out already in order, forward or backward.
const sorted = o => o.every((x, i) => x === i) || o.every((x, i) => x === o.length - 1 - i)
export function makeItem(q) {
  if (q.type !== 'mc' && q.type !== 'order') return { id: q.id, order: null, a: null }
  let order = shuffle(q.options.map((_, i) => i))
  while (q.type === 'order' && sorted(order)) order = shuffle(order)
  return { id: q.id, order, a: null }
}

/** The same question again, with the choices in a new order. In multiple choice, the right answer is never under the same letter as last time. */
export function retryItem(q, last) {
  if (q.type === 'order') { let item; do item = makeItem(q); while (last.order && String(item.order) === String(last.order)); return item }
  const item = makeItem(q), at = order => order.findIndex(i => q.options[i].correct)
  while (item.order && last.order && at(item.order) === at(last.order)) item.order = shuffle(item.order)
  return item
}

/** Pick n questions. Ones the student has seen least come up first, with enough chance mixed in to vary. */
export function pickQuiz(pool, n, attempts = [], random = Math.random) {
  const seen = {}
  for (const t of attempts) seen[t.id] = (seen[t.id] || 0) + 1
  const ranked = pool.map(q => [q, (seen[q.id] || 0) + random() * 1.5]).sort((a, b) => a[1] - b[1])
  return shuffle(ranked.slice(0, n).map(r => r[0]), random).map(makeItem)
}

/** A different question on the same skill, avoiding ones in `avoid` for as long as there are others left. */
export function similar(questions, q, avoid = [], random = Math.random) {
  const same = shuffle(questions.filter(x => x.skill === q.skill && x.id !== q.id), random)
  if (!same.length) return null
  const rank = x => avoid.lastIndexOf(x.id)
  return same.sort((a, b) => rank(a) - rank(b))[0]
}

/**
 * How a student is doing on each skill. A skill is a weak spot once a question on it is missed,
 * and stops being one after two right answers in a row.
 */
export function skillStats(skills, questions, attempts) {
  const skillOf = Object.fromEntries(questions.map(q => [q.id, q.skill]))
  const runs = {}
  for (const t of attempts) if (skillOf[t.id]) (runs[skillOf[t.id]] ||= []).push(!!t.ok)
  return skills.map(s => {
    const r = runs[s.id] || [], right = r.filter(Boolean).length
    const cleared = r.length >= 2 && r.at(-1) && r.at(-2)
    return { ...s, tries: r.length, right, weak: r.includes(false) && !cleared }
  })
}

export const message = pct => pct === 100 ? 'Perfect Score!' : pct >= 80 ? 'Great Job!' : pct >= 60 ? 'Not Bad' : pct >= 40 ? 'Keep Practicing' : 'More Practice Needed'
