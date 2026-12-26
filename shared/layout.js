// Lays out crosswords. Every word crosses at least one other word, so the grid is always in one piece.
import { alsoRight, keyOf, letters } from './vocab.js'
import { share, shuffle } from './quiz.js'

// Small grids fit phones best, so a larger one is used only when the words won't fit otherwise.
const SIZES = [[13, 15], [15, 17], [17, 19]], LARGE = [[15, 17], [17, 19], [17, 23]]
/** The longest word that fits in every size of grid that a made puzzle may use. */
export const LONGEST = 17
export const canCross = w => !w.term.includes('/') && letters(w).length <= LONGEST
// Consumer and heterotroph would each fit the other's clue, so only one of them can be in a puzzle.
const clash = (a, b) => alsoRight(a).includes(b.term) || alsoRight(b).includes(a.term)

// Squares are kept in one flat list, because making a puzzle looks at them millions of times. The first word starts in the middle.
const SIDE = 64, MID = 32
const ALONG = { true: SIDE, false: 1 }, BESIDE = { true: 1, false: SIDE }

/** One try at a layout. `caps` limits how many words may come from each chapter. */
export function layout(pool, { wide: WIDE, tall: TALL, want, random, bonus = () => 0, caps }) {
  const grid = new Uint8Array(SIDE * SIDE), taken = { true: new Uint8Array(SIDE * SIDE), false: new Uint8Array(SIDE * SIDE) }, where = {}, placed = [], count = {}
  const spell = new Map(pool.map(w => [w, letters(w)])), code = new Map(pool.map(w => [w, [...spell.get(w)].map(c => c.charCodeAt(0))]))
  let box = { x0: MID, x1: MID, y0: MID, y1: MID }, squares = 0
  const grow = (x, y, down, n) => ({ x0: Math.min(box.x0, x), y0: Math.min(box.y0, y), x1: Math.max(box.x1, down ? x : x + n - 1), y1: Math.max(box.y1, down ? y + n - 1 : y) })
  const wide = b => b.x1 - b.x0 + 1, tall = b => b.y1 - b.y0 + 1
  const allowed = w => (!caps || (count[w.ch] || 0) < caps[w.ch]) && !placed.some(p => clash(p.w, w))

  /** How many letters a word would share here, or 0 if it can't go here. */
  const crossings = (s, x, y, down) => {
    const n = s.length
    if (Math.max(box.x1, down ? x : x + n - 1) - Math.min(box.x0, x) >= WIDE || Math.max(box.y1, down ? y + n - 1 : y) - Math.min(box.y0, y) >= TALL) return 0
    const start = y * SIDE + x, step = ALONG[down], side = BESIDE[down], used = taken[down]
    if (grid[start - step] || grid[start + step * n]) return 0
    let shared = 0
    for (let i = 0, at = start; i < n; i++, at += step) {
      // A square can be in one word each way, so MASS can't hide inside ATOMIC MASS.
      if (grid[at]) { if (grid[at] !== s[i] || used[at]) return 0; shared++ }
      else if (grid[at + side] || grid[at - side]) return 0
    }
    return shared
  }
  const put = (w, x, y, down) => {
    const s = code.get(w)
    box = placed.length ? grow(x, y, down, s.length) : { x0: x, y0: y, x1: down ? x : x + s.length - 1, y1: down ? y + s.length - 1 : y }
    s.forEach((c, i) => { const at = y * SIDE + x + ALONG[down] * i; if (!grid[at]) { grid[at] = c; squares++; (where[c] ||= []).push(at) } taken[down][at] = 1 })
    placed.push({ w, x, y, down }); count[w.ch] = (count[w.ch] || 0) + 1
  }

  let rest = shuffle(pool, random)
  const first = rest.find(w => allowed(w) && spell.get(w).length <= WIDE)
  if (!first) return { w: 0, h: 0, score: 0, placed: [] }
  rest = rest.filter(w => w !== first)
  put(first, MID, MID, random() < .5)
  for (let pass = 0; pass < 3; pass++) for (const w of [...rest]) {
    if (placed.length === want) break
    if (!allowed(w)) continue
    const s = code.get(w)
    let best = null
    for (let i = 0; i < s.length; i++) for (const at of where[s[i]] || []) for (const down of [true, false]) {
      if (taken[down][at]) continue
      const gx = at % SIDE, gy = (at - gx) / SIDE, x = down ? gx : gx - i, y = down ? gy - i : gy, n = crossings(s, x, y, down)
      if (n) { const b = grow(x, y, down, s.length), score = n * 12 - wide(b) * tall(b) / 8 + random() * 4; if (!best || score > best.score) best = { x, y, down, score } }
    }
    if (!best) continue
    put(w, best.x, best.y, best.down)
    rest = rest.filter(r => r !== w)
  }
  const shared = placed.reduce((n, p) => n + spell.get(p.w).length, 0) - squares, w = wide(box), h = tall(box)
  return { w, h, score: placed.reduce((n, p) => n + 100 + bonus(p.w), 0) + shared * 6 - w * h / 4, placed: placed.map(p => ({ k: keyOf(p.w), x: p.x - box.x0, y: p.y - box.y0, down: p.down })) }
}

/** Number the squares the usual way: left to right, top to bottom. */
export function number({ w, h, placed }) {
  const starts = [...new Set(placed.map(p => p.y * 100 + p.x))].sort((a, b) => a - b)
  const entries = placed.map(({ k, x, y, down }) => ({ n: starts.indexOf(y * 100 + x) + 1, dir: down ? 'down' : 'across', x, y, k }))
  return { w, h, entries: entries.sort((a, b) => a.dir.localeCompare(b.dir) || a.n - b.n) }
}

/**
 * The best of many tries. Stops at the first grid size where at least `enough` words fit.
 * In the browser it also stops after `plenty` full layouts, or when the time is `until`, so slow devices don't wait long.
 */
export function search(pool, { want, enough = want, tries = 700, sizes = SIZES, plenty = Infinity, until = Infinity, ...rest }) {
  let best, full = 0
  for (const [wide, tall] of sizes) {
    const fit = pool.filter(w => letters(w).length <= tall)
    for (let i = 0; i < tries * (wide > 15 ? 5 : 1) && full < plenty && (!best || Date.now() < until); i++) {
      const l = layout(fit, { ...rest, want, wide, tall })
      if (l.placed.length >= want) full++
      if (!best || l.score > best.score) best = l
    }
    if (best.placed.length >= enough) break
  }
  return best
}

/**
 * Make a puzzle in the browser. `amounts` says how many random words from each chapter go into the pool, and the puzzle
 * takes its words from the pool in proportion. Words in `old` are used only when they are needed, so a new puzzle feels new.
 * A few combinations of words won't fit, so a puzzle can have fewer words than asked for.
 */
export function make(words, amounts, want, { random = Math.random, old = [], tries = 60, ms = 1500 } = {}) {
  const from = Object.keys(amounts), pick = ch => shuffle(words.filter(w => w.ch === ch && canCross(w)), random).slice(0, amounts[ch]), sizes = want > 14 ? LARGE : SIZES
  const until = Date.now() + ms, bonus = w => old.includes(keyOf(w)) ? -30 : 0
  let best
  for (let round = 0; round < 6 && (!best || Date.now() < until); round++) {
    const pool = from.flatMap(pick), n = Math.min(want, pool.length), have = from.map(ch => pool.filter(w => w.ch === ch).length)
    const parts = share(n, have.map(x => ({ weight: x, max: x }))), caps = Object.fromEntries(from.map((ch, i) => [ch, parts[i]]))
    // The last rounds let chapters go over their share, because a full puzzle matters more than an exact mix.
    const l = search(pool, { want: n, tries, sizes, random, bonus, plenty: 8, until, caps: round < 4 ? caps : undefined })
    if (!best || l.placed.length > best.placed.length) best = l
    if (best.placed.length >= n) break
  }
  return number(best)
}
