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

/** `a` is the index of the chosen option for multiple choice, the typed text for vocab, or the list of options in order. */
export function grade(q, a, terms) {
  if (a === null || a === undefined || a === '') return { ok: false }
  // Ordering questions list their options in the right order. Every place has to be right.
  if (q.type === 'order') return { ok: Array.isArray(a) && a.length === q.options.length && a.every((x, i) => x === i) }
  return q.type === 'mc' ? { ok: !!q.options[a]?.correct } : gradeTyped(q, a, terms)
}
