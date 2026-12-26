export function shuffle(list, random = Math.random) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

// Ordering questions never start out already in order, forward or backward.
const sorted = o => o.every((x, i) => x === i) || o.every((x, i) => x === o.length - 1 - i)
// How often a question with one short, clear answer is asked without its choices.
export const TYPED = .3
export function makeItem(q, random = Math.random) {
  if (q.typed && random() < TYPED) return { id: q.id, order: null, a: null, typed: true }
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

// The default mix: Chapter 2 gets a little more than the others, and vocab is 15% of the quiz.
export const MIX = { 2: 66, 3: 54, 4: 54, 5: 54, 6: 54, 7: 54, V: 15 }

/**
 * Work out how many questions of each kind a quiz gets. `mix` has a 0 to 100 setting for each chapter and
 * for vocab (V), which is its percent of the quiz. Vocab comes from the same chapters, or from all of them when every chapter is at 0.
 * `ties` is the order in which chapters win a leftover question.
 */
export function planMix(n, mix, { questions, words }, ties = Object.keys(MIX).filter(k => k !== 'V')) {
  const count = (list, c) => list.filter(x => String(x.ch) === c).length, none = ties.every(c => !mix[c]), weight = c => none ? 1 : mix[c]
  const qs = ties.map(c => ({ weight: mix[c], max: count(questions, c) })), vs = ties.map(c => ({ weight: weight(c), max: count(words, c) }))
  const room = list => list.reduce((a, p) => a + (p.weight > 0 ? p.max : 0), 0), max = (mix.V < 100 ? room(qs) : 0) + (mix.V ? room(vs) : 0)
  const [nv, nq] = share(n, [{ weight: mix.V, max: room(vs) }, { weight: none ? 0 : 100 - mix.V, max: room(qs) }])
  const a = share(nq, qs), b = share(nv, vs), total = nq + nv
  return { total, max, vocab: nv, chapters: Object.fromEntries(ties.map((c, i) => [c, a[i]])), words: Object.fromEntries(ties.map((c, i) => [c, b[i]])),
    short: (nv === room(vs) && total * mix.V / 100 > nv + 1) || (nq === room(qs) && nq > 0 && total * (100 - mix.V) / 100 > nq + 1) || qs.some((p, i) => p.weight > 0 && a[i] === p.max && nq * p.weight / qs.reduce((x, y) => x + y.weight, 0) > a[i] + 1) }
}

export function pickMix(plan, { questions, words }, attempts = [], random = Math.random) {
  const from = (list, counts) => Object.entries(counts).flatMap(([c, n]) => pickQuiz(list.filter(x => String(x.ch) === c), n, attempts, random))
  return shuffle([...from(questions, plan.chapters), ...from(words, plan.words)], random)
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
