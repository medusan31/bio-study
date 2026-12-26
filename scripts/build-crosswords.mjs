// Lays out the chapter crosswords and saves them to src/data/crosswords.json. Run it after changing vocab words:
//   npm run crosswords
import fs from 'node:fs'
import { number, search } from '../shared/layout.js'
import { isFinals } from '../shared/vocab.js'

const read = f => JSON.parse(fs.readFileSync(new URL(`../src/data/${f}`, import.meta.url), 'utf8'))
const words = [...read('science.json'), ...read('vocab.json')].filter(w => w.ch !== 'M' && !w.term.includes('/'))
const guides = read('guides.json'), WANT = 14

// Repeatable random numbers, so the same words always give the same puzzles.
let seed = 20261224
const random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 }

function puzzle(id, title, pool, bonus) {
  const p = number(search(pool, { want: WANT, enough: 12, random, bonus }))
  console.log(`${title}: ${p.w}x${p.h}, ${p.entries.length} words`)
  return { id, title, ...p }
}

const chapters = guides.filter(g => g.id !== 'M').map(g => {
  const own = words.filter(w => w.ch === g.id), finals = own.filter(isFinals)
  return puzzle(g.id, g.title, finals.length > WANT ? finals : own, w => isFinals(w) ? 50 : 0)
})
fs.writeFileSync(new URL('../src/data/crosswords.json', import.meta.url), '[\n' + chapters.map(p => JSON.stringify(p)).join(',\n') + '\n]\n')
