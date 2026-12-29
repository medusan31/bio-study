// How the crosswords behave: moving, typing, checking and revealing. The page only draws the result.
import { letters } from './vocab.js'

export const NEW = { fill: {}, marks: {}, pencil: {}, at: null, pencilOn: false, instant: false, helped: false, skip: true, time: 0, done: false }

/** Every square with its letter, its number and the words that cross it. */
export function build(p, word) {
  const cells = {}, entries = p.entries.map((e, i) => {
    const w = word[e.k], text = letters(w), keys = [...text].map((_, j) => e.dir === 'down' ? `${e.x},${e.y + j}` : `${e.x + j},${e.y}`)
    keys.forEach((k, j) => { cells[k] ||= { k, x: e.dir === 'down' ? e.x : e.x + j, y: e.dir === 'down' ? e.y + j : e.y, c: text[j] }; cells[k][e.dir] = i })
    cells[keys[0]].n = e.n
    return { ...e, i, keys, w }
  })
  return { v: p.v || 1, w: p.w, h: p.h, cells, entries, list: Object.values(cells).sort((a, b) => a.y - b.y || a.x - b.x) }
}

export const start = b => ({ ...NEW, v: b.v, at: { k: b.entries[0].keys[0], dir: b.entries[0].dir } })
/**
 * Pick up a saved puzzle. If words in it were replaced since then (`v` went up, and the new entries say `since` when), keep every
 * letter that still belongs and leave the new words blank. A finished puzzle stays finished.
 */
export function resume(b, saved) {
  let g = { ...start(b), ...saved }
  if (saved && (saved.v || 1) < b.v) {
    const stays = c => ['across', 'down'].some(d => c[d] !== undefined && (b.entries[c[d]].since || 1) <= (saved.v || 1))
    const keep = o => Object.fromEntries(Object.entries(o || {}).filter(([k]) => b.cells[k] && stays(b.cells[k])))
    g = { ...g, v: b.v, fill: g.done ? Object.fromEntries(b.list.map(c => [c.k, c.c])) : keep(g.fill), marks: keep(g.marks), pencil: keep(g.pencil) }
  }
  return b.cells[g.at?.k]?.[g.at.dir] === undefined ? { ...g, at: start(b).at } : g
}
export const entryAt = (b, g) => b.entries[b.cells[g.at.k][g.at.dir]]
const other = dir => dir === 'down' ? 'across' : 'down'
/** Go to a square, keeping the direction if a word runs that way there. */
const to = (b, g, k, dir = g.at.dir) => ({ ...g, at: { k, dir: b.cells[k][dir] === undefined ? other(dir) : dir } })
// Letters that were checked and right, or revealed, can't be changed.
const locked = (g, k) => g.marks[k] === 'right' || g.marks[k] === 'shown'
const drop = (o, k) => { const { [k]: _, ...rest } = o; return rest }
const finish = (b, g) => ({ ...g, done: b.list.every(c => g.fill[c.k] === c.c) })

export const openClue = (b, g, i) => { const e = b.entries[i]; return to(b, g, e.keys.find(k => !g.fill[k]) || e.keys[0], e.dir) }
export const nextClue = (b, g, by) => openClue(b, g, (entryAt(b, g).i + by + b.entries.length) % b.entries.length)
export const toggle = (b, g) => to(b, g, g.at.k, other(g.at.dir))
export const pick = (b, g, k) => k === g.at.k ? toggle(b, g) : to(b, g, k)

/** The first press of an arrow turns to face that way. The next ones move, jumping over black squares. */
export function arrow(b, g, dx, dy) {
  const dir = dx ? 'across' : 'down', c = b.cells[g.at.k]
  if (g.at.dir !== dir && c[dir] !== undefined) return to(b, g, g.at.k, dir)
  for (let x = c.x + dx, y = c.y + dy; x >= 0 && y >= 0 && x < b.w && y < b.h; x += dx, y += dy) if (b.cells[`${x},${y}`]) return to(b, g, `${x},${y}`, dir)
  return g
}
export const edge = (b, g, last) => to(b, g, entryAt(b, g).keys.at(last ? -1 : 0))

function advance(b, g, wasEmpty) {
  const e = entryAt(b, g), i = e.keys.indexOf(g.at.k), blank = k => !g.fill[k]
  // Filling a blank skips letters that are already there, unless that is turned off. Typing over a letter goes to the very next square.
  const next = wasEmpty && g.skip ? e.keys.slice(i + 1).find(blank) : e.keys[i + 1]
  if (next) return to(b, g, next)
  const back = e.keys.find(blank)
  if (back) return to(b, g, back)
  for (let j = 1; j < b.entries.length; j++) { const n = (e.i + j) % b.entries.length; if (b.entries[n].keys.some(blank)) return openClue(b, g, n) }
  return g
}

export function type(b, g, letter) {
  const { k } = g.at, wasEmpty = !g.fill[k]
  if (g.done) return g
  if (locked(g, k)) return advance(b, g, false)
  let n = { ...g, fill: { ...g.fill, [k]: letter }, marks: drop(g.marks, k), pencil: g.pencilOn ? { ...g.pencil, [k]: 1 } : drop(g.pencil, k) }
  if (g.instant) n = check(b, n, [k])
  return finish(b, advance(b, n, wasEmpty))
}

export function erase(b, g, moveBack = true) {
  if (g.done) return g
  const keys = entryAt(b, g).keys, i = keys.indexOf(g.at.k), here = g.fill[g.at.k] && !locked(g, g.at.k)
  const k = here || !moveBack || !i ? g.at.k : keys[i - 1], n = to(b, g, k)
  return locked(g, k) ? n : clear(n, [k])
}

export const clear = (g, keys) => keys.reduce((n, k) => locked(n, k) ? n : { ...n, fill: drop(n.fill, k), marks: drop(n.marks, k), pencil: drop(n.pencil, k) }, g)

export function check(b, g, keys) {
  const marks = { ...g.marks }; let pencil = g.pencil
  for (const k of keys) if (g.fill[k] && !locked(g, k)) { const ok = g.fill[k] === b.cells[k].c; marks[k] = ok ? 'right' : 'wrong'; if (ok) pencil = drop(pencil, k) }
  return { ...g, marks, pencil, helped: true }
}

export function reveal(b, g, keys) {
  const fill = { ...g.fill }, marks = { ...g.marks }; let pencil = g.pencil
  for (const k of keys) if (!locked(g, k)) { marks[k] = fill[k] === b.cells[k].c ? 'right' : 'shown'; fill[k] = b.cells[k].c; pencil = drop(pencil, k) }
  return finish(b, { ...g, fill, marks, pencil, helped: true })
}

export const setInstant = (b, g, on) => { const n = { ...g, instant: on }; return on ? check(b, n, Object.keys(g.fill)) : n }
export const isFull = (b, g) => b.list.every(c => g.fill[c.k])
