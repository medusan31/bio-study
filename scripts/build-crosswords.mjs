// Lays out the crosswords and saves them to src/data/crosswords.json. Run it after changing vocab words:
//   npm run crosswords
import fs from 'node:fs'
import { isFinals, keyOf, letters } from '../shared/vocab.js'

const read = f => JSON.parse(fs.readFileSync(new URL(`../src/data/${f}`, import.meta.url), 'utf8'))
const words = [...read('science.json'), ...read('vocab.json')].filter(w => w.ch !== 'M' && !w.term.includes('/'))
const guides = read('guides.json'), WANT = 14, TRIES = 700
// Small grids fit phones best, so larger ones are used only when long words won't fit otherwise.
const SIZES = [[13, 15], [15, 17], [17, 19]]

// Repeatable random numbers, so the same words always give the same puzzles.
let seed = 20261224
const random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 }
const mix = a => a.map(x => [random(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1])

function layout(pool, WIDE, TALL, bonus) {
  const grid = new Map(), taken = new Set(), at = (x, y) => grid.get(x + ',' + y), placed = []
  let box = { x0: 0, x1: 0, y0: 0, y1: 0 }
  const grow = (x, y, down, n) => ({ x0: Math.min(box.x0, x), y0: Math.min(box.y0, y), x1: Math.max(box.x1, down ? x : x + n - 1), y1: Math.max(box.y1, down ? y + n - 1 : y) })
  const wide = b => b.x1 - b.x0 + 1, tall = b => b.y1 - b.y0 + 1

  /** How many letters a word would share here, or 0 if it can't go here. */
  const crossings = (s, x, y, down) => {
    const [dx, dy] = down ? [0, 1] : [1, 0], b = grow(x, y, down, s.length)
    if (wide(b) > WIDE || tall(b) > TALL || at(x - dx, y - dy) || at(x + dx * s.length, y + dy * s.length)) return 0
    let shared = 0
    for (let i = 0; i < s.length; i++) {
      const cx = x + dx * i, cy = y + dy * i, c = at(cx, cy)
      // A square can be in one word each way, so MASS can't hide inside ATOMIC MASS.
      if (c) { if (c !== s[i] || taken.has(`${cx},${cy},${down}`)) return 0; shared++ }
      else if (at(cx + dy, cy + dx) || at(cx - dy, cy - dx)) return 0
    }
    return shared
  }
  const put = (w, x, y, down) => {
    const s = letters(w)
    box = placed.length ? grow(x, y, down, s.length) : { x0: x, y0: y, x1: down ? x : x + s.length - 1, y1: down ? y + s.length - 1 : y };
    [...s].forEach((c, i) => { const k = down ? `${x},${y + i}` : `${x + i},${y}`; grid.set(k, c); taken.add(`${k},${down}`) })
    placed.push({ w, x, y, down })
  }

  let rest = mix(pool)
  put(rest.shift(), 0, 0, random() < .5)
  for (let pass = 0; pass < 3; pass++) for (const w of [...rest]) {
    if (placed.length === WANT) break
    const s = letters(w), spots = []
    for (const [k, c] of grid) for (let i = 0; i < s.length; i++) if (s[i] === c) for (const down of [true, false]) {
      const [gx, gy] = k.split(',').map(Number), x = down ? gx : gx - i, y = down ? gy - i : gy, n = crossings(s, x, y, down)
      if (n) { const b = grow(x, y, down, s.length); spots.push({ x, y, down, score: n * 12 - wide(b) * tall(b) / 8 + random() * 4 }) }
    }
    if (!spots.length) continue
    const best = spots.reduce((a, b) => b.score > a.score ? b : a)
    put(w, best.x, best.y, best.down)
    rest = rest.filter(r => r !== w)
  }
  const shared = placed.reduce((n, p) => n + letters(p.w).length, 0) - grid.size, w = wide(box), h = tall(box)
  return { w, h, score: placed.reduce((n, p) => n + 100 + bonus(p.w), 0) + shared * 6 - w * h / 4, placed: placed.map(p => ({ k: keyOf(p.w), x: p.x - box.x0, y: p.y - box.y0, down: p.down })) }
}

const used = new Set()
function puzzle(id, title, pool, bonus = () => 0) {
  let best
  for (const [wide, tall] of SIZES) {
    const fit = pool.filter(w => letters(w).length <= tall)
    for (let i = 0; i < TRIES * (wide > 15 ? 5 : 1); i++) { const l = layout(fit, wide, tall, bonus); if (!best || l.score > best.score) best = l }
    if (best.placed.length >= 12) break
  }
  best.placed.forEach(p => used.add(p.k))
  // Number the squares the usual way: left to right, top to bottom.
  const starts = [...new Set(best.placed.map(p => p.y * 100 + p.x))].sort((a, b) => a - b)
  const entries = best.placed.map(({ k, x, y, down }) => ({ n: starts.indexOf(y * 100 + x) + 1, dir: down ? 'down' : 'across', x, y, k }))
  entries.sort((a, b) => a.dir.localeCompare(b.dir) || a.n - b.n)
  console.log(`${title}: ${best.w}x${best.h}, ${entries.length} words`)
  return { id, title, w: best.w, h: best.h, entries }
}

const chapters = guides.filter(g => g.id !== 'M').map(g => {
  const own = words.filter(w => w.ch === g.id), finals = own.filter(isFinals)
  return puzzle(g.id, g.title, finals.length > WANT ? finals : own, w => isFinals(w) ? 50 : 0)
})
// The two reviews use finals words the chapter puzzles left out, so together they cover as much as they can.
// Chapter 2 has the most words, so the others get a bonus to keep the reviews mixed.
const review = n => puzzle('finals-' + n, `Finals review ${n}`, words.filter(w => isFinals(w) && !used.has(keyOf(w))), w => w.ch === '2' ? 0 : 40)
const all = [review(1), review(2), ...chapters], finals = words.filter(isFinals)
console.log(`Finals words covered: ${finals.filter(w => used.has(keyOf(w))).length} of ${finals.length}`)
fs.writeFileSync(new URL('../src/data/crosswords.json', import.meta.url), '[\n' + all.map(p => JSON.stringify(p)).join(',\n') + '\n]\n')
