import { elements, findable } from '../shared/elements.js'
import * as cw from '../shared/crossword.js'
import { canCross, make } from '../shared/layout.js'
import { calculate } from '../shared/calc.js'
import { TWINS, alsoRight, both, gradeVocab, onList, keyOf, letters, noTwins, pickVocab, plain } from '../shared/vocab.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { gradeShort, gradeTyped, grade, normalize, readNumber } from '../shared/grade.js'
import { clearedBy, POOL, chapterPool, makeItem, newest, pickFromPool, pickQuiz, planPool, poolLimits, retryItem, share, similar, skillStats, standing, withRedos } from '../shared/quiz.js'
const load = f => JSON.parse(fs.readFileSync(new URL(`../src/data/${f}.json`, import.meta.url), 'utf8'))
const Q = load('questions'), K = load('skills'), V = load('vocab'), G = load('guides'), terms = V.map(v => v.term)
const by = w => Q.find(q => q.answers?.includes(w))

test('typed answers forgive case, plurals and small typos', () => {
  for (const [w, s] of [['immigration', ' Immigration '], ['immigration', 'imigration'], ['niche', 'niches'], ['estuary', 'Estuaries'], ['heterotroph', 'hetrotroph'], ['mutualism', 'mutalism'], ['isotope', 'isotpoe']])
    assert.equal(gradeTyped(by(w), s, terms).ok, true, s)
})
test('typed answers reject other real terms, even when they are close', () => {
  for (const [w, s] of [['immigration', 'emigration'], ['immigration', 'emmigration'], ['cohesion', 'adhesion'], ['monomer', 'polymer'], ['heterotroph', 'autotroph'], ['mutualism', 'commensalism'], ['renewable', 'nonrenewable'], ['isotope', 'ion'], ['niche', ''], ['niche', 'x']])
    assert.equal(gradeTyped(by(w), s, terms).ok, false, s)
})
test('every vocab question accepts its answers and rejects its confused terms', () => {
  for (const q of Q.filter(q => q.type === 'vocab')) {
    for (const a of q.answers) assert.ok(grade(q, a, terms).ok, a)
    for (const c of q.confused) assert.ok(!grade(q, c.term, terms).ok, `${q.id}: ${c.term}`)
  }
})
test('question bank is complete', () => {
  assert.equal(new Set(Q.map(q => q.id)).size, Q.length)
  assert.ok(Q.length >= 339)
  for (const k of K) assert.ok(Q.filter(q => q.skill === k.id).length >= 5, k.id)
  for (const q of Q.filter(q => q.type === 'mc')) {
    assert.equal(q.options.length, 4); assert.equal(q.options.filter(o => o.correct).length, 1)
    for (const o of q.options) assert.ok(o.correct ? o.why : o.tempting && o.wrong, q.id)
  }
  const lessons = new Set(G.flatMap(g => g.lessons.map(l => l.id)))
  for (const x of [...K, ...V]) for (const l of x.lesson.split('–')) assert.ok(lessons.has(l), l)
  assert.equal(new Set(V.map(v => v.ch + normalize(v.term))).size, V.length)
})
test('similar questions share the skill and avoid ones already seen', () => {
  const q = Q[0], avoid = [q.id]
  for (let i = 1; i < Q.filter(x => x.skill === q.skill).length; i++) { const s = similar(Q, q, avoid); assert.equal(s.skill, q.skill); assert.ok(!avoid.includes(s.id)); avoid.push(s.id) }
  assert.equal(similar(Q, q, avoid).id, avoid[1]) // all used: the oldest comes back first
})
test('quizzes have no repeats and prefer unseen questions', () => {
  const pool = Q.filter(q => q.ch === 5), seen = pool.slice(0, 10).flatMap(q => [1, 2].map(() => ({ id: q.id, ok: true })))
  const quiz = pickQuiz(pool, pool.length - 10, seen)
  assert.equal(new Set(quiz.map(i => i.id)).size, quiz.length)
  assert.ok(quiz.every(i => !seen.some(s => s.id === i.id)))
})
test('a weak spot clears after two right answers in a row', () => {
  const a = Q.filter(q => q.skill === 'ph').map(q => q.id), weak = oks => skillStats(K, Q, oks.map((ok, i) => ({ id: a[i % 5], ok }))).find(s => s.id === 'ph').weak
  assert.equal(weak([]), false); assert.equal(weak([true]), false); assert.equal(weak([false]), true)
  assert.equal(weak([false, true]), true); assert.equal(weak([false, true, true]), false); assert.equal(weak([true, true, false]), true)
})
test('energy practice problems have correct answers', async () => {
  const src = fs.readFileSync(new URL('../src/pages/Sims.jsx', import.meta.url), 'utf8')
  const code = src.slice(src.indexOf('const UNITS'), src.indexOf('function Practice')).replaceAll('export ', '')
  const makeProblem = new Function(code + 'return makeProblem')()
  const level = { producers: 0, 'primary consumers': 1, 'secondary consumers': 2, 'tertiary consumers': 3 }, joules = { J: 1, kJ: 1000, MJ: 1e6 }
  for (let i = 0; i < 500; i++) {
    const p = makeProblem(), m = /The (.+?) in an ecosystem hold ([\d,]+) (\w+) .*many (\w+) .*? the (.+?)\?/.exec(p.text)
    const want = +m[2].replaceAll(',', '') * joules[m[3]] / 10 ** (level[m[5]] - level[m[1]]) / joules[m[4]]
    assert.ok(Math.abs(want - p.answer) <= want * 1e-9, p.text)
  }
})

import { climbList, isLetter, points, speedDeck, tend, tiles, times } from '../shared/games.js'
import { MIX, differ, meant } from '../shared/mixups.js'
import { mixed } from '../shared/steady.js'
import { DEPENDENT, INDEPENDENT, KINDS, run } from '../shared/species.js'
const W = V.filter(v => /\d/.test(v.ch)), T = W.map(w => w.term)
const guides = JSON.parse(fs.readFileSync(new URL('../src/data/guides.json', import.meta.url), 'utf8'))
const X = JSON.parse(fs.readFileSync(new URL('../src/data/crosswords.json', import.meta.url), 'utf8'))

test('the calculator gets sums right', () => {
  for (const [t, v] of [['50000×10%', 5000], ['1+2×3', 7], ['(6+9+4+8+3)÷5×400', 2400], ['200+10%', 220], ['200-10%', 180], ['0.1+0.2', 0.3], ['-5+8', 3], ['3×−2', -6], ['2(3+4)', 14], ['1,000/8', 125], ['25×10×10×10÷1000', 25], ['1e+21×2', 2e21], ['5.', 5]]) assert.equal(calculate(t), v, t)
  for (const t of ['', '5+', '(2+3', '5÷0', '2+)', '1..2', '%']) assert.equal(calculate(t), null, t)
})

test('every vocab word is graded right, and never accepts a different word', () => {
  for (const w of W) {
    for (const a of [plain(w), plain(w).toLowerCase() + 's', ...alsoRight(w)]) assert.ok(gradeVocab({ a }, w, T).ok, `${w.term}: ${a}`)
    for (const x of W) if (x !== w && !alsoRight(w).includes(x.term)) assert.ok(!gradeVocab({ a: plain(x) }, w, T).ok, `${x.term} for ${w.term}`)
  }
})

test('words that mean the same thing are shown together and never asked together', () => {
  const w = t => W.find(x => x.term === t)
  for (const [a, b] of Object.entries(TWINS)) { assert.equal(both(w(a)), both(w(b))); assert.ok(alsoRight(w(a)).includes(b) && alsoRight(w(b)).includes(a)); assert.equal(noTwins([w(a), w(b)]).length, 1); assert.equal(noTwins([w(b), w('Biome'), w(a)])[0], w(b)) }
  assert.equal(noTwins(W).length, W.length - 2); assert.equal(both(w('Consumer')), 'Heterotroph/consumer'); assert.equal(both(w('Biome')), 'Biome')
  // Both names shown for a word are ones that would be accepted, and the meaning never gives either one away.
  for (const x of W) { const names = both(x).split('/'); if (x.term.includes('/')) continue; for (const n of names) { assert.ok(gradeVocab({ a: n }, x, T).ok, `${x.term}: ${n}`); assert.ok(names.length === 1 || !x.def.toLowerCase().includes(n.toLowerCase()), x.term) } }
  for (let i = 0; i < 200; i++) { const t = pickVocab(W.filter(x => x.ch === '4'), 99, {}, W).map(q => both(W.find(x => keyOf(x) === q.k))); assert.equal(new Set(t).size, t.length) }
  const tundra = short['biomes-1']; for (const a of ['taiga', 'boreal forest', 'Boreal forest/taiga']) { const g = gradeShort(tundra, a, terms); assert.ok(!g.ok && tundra.options[g.choice].text === 'Boreal forest/taiga', a) }
})

test('vocab quizzes mix typing and choices fairly', () => {
  for (let i = 0; i < 100; i++) {
    const quiz = pickVocab(W, 30, {}, W)
    assert.equal(new Set(quiz.map(q => q.k)).size, 30); assert.equal(quiz.filter(q => q.options).length, 10)
    for (const q of quiz.filter(q => q.options)) {
      const w = W.find(x => keyOf(x) === q.k)
      assert.equal(new Set(q.options).size, 4); assert.ok(q.options.includes(q.k))
      for (const k of q.options) if (k !== q.k) assert.ok(!alsoRight(w).includes(W.find(x => keyOf(x) === k).term))
    }
  }
  assert.equal(pickVocab(W.slice(0, 1), 1, {}, W).length, 1)
})

test('vocab meanings do not contain the whole answer', () => {
  for (const w of W) assert.ok(!plain(w).toLowerCase().split(/[ -]/).every(p => new RegExp(`\\b${p}s?\\b`, 'i').test(w.def)), w.term)
})

function sound(p, least) {
  const at = {}, seen = new Set(p.entries.map(e => e.k))
  assert.equal(seen.size, p.entries.length); assert.ok(p.entries.length >= least, `${p.title} ${p.entries.length}`)
  for (const e of p.entries) [...letters(W.find(w => keyOf(w) === e.k))].forEach((c, i) => {
    const x = e.x + (e.dir === 'across' ? i : 0), y = e.y + (e.dir === 'down' ? i : 0)
    assert.ok(x < p.w && y < p.h); assert.ok(!at[[x, y]] || at[[x, y]] === c, p.title); at[[x, y]] = c
  })
  // Every run of letters must be a word with a clue.
  const runs = []
  for (const [dir, w, h] of [['across', p.w, p.h], ['down', p.h, p.w]]) for (let b = 0; b < h; b++) for (let a = 0, s = ''; a <= w; a++) { const c = at[dir === 'across' ? [a, b] : [b, a]]; if (c) s += c; else { if (s.length > 1) runs.push(`${dir} ${dir === 'across' ? [a - s.length, b] : [b, a - s.length]} ${s}`); s = '' } }
  assert.deepEqual(runs.sort(), p.entries.map(e => `${e.dir} ${[e.x, e.y]} ${letters(W.find(w => keyOf(w) === e.k))}`).sort(), p.title)
  // Every word must connect to the rest.
  const todo = [Object.keys(at)[0]], done = new Set(todo)
  while (todo.length) { const [x, y] = todo.pop().split(',').map(Number); for (const k of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].map(String)) if (at[k] && !done.has(k)) { done.add(k); todo.push(k) } }
  assert.equal(done.size, Object.keys(at).length, p.title)
}

test('crosswords are laid out correctly', () => { assert.equal(X.length, 6); for (const p of X) sound(p, 11) })

test('ready-made crosswords never use two words that mean the same thing', () => {
  for (const p of X) { const t = p.entries.map(e => W.find(w => keyOf(w) === e.k)); assert.equal(noTwins(t).length, t.length, p.title); for (const a of t) for (const b of t) assert.ok(!alsoRight(a).includes(b.term), `${p.title}: ${a.term} and ${b.term}`) }
})

test('a crossword started before some of its words were replaced keeps the letters that still belong', () => {
  const words = { cat: { term: 'Cat' }, acid: { term: 'Acid' }, bag: { term: 'Bag' } }, puzzle = (v, k) => cw.build({ v, w: 3, h: 4, entries: [{ n: 1, dir: 'across', x: 0, y: 0, k, since: v }, { n: 2, dir: 'down', x: 1, y: 0, k: 'acid' }] }, words)
  const old = puzzle(1, 'cat'), now = puzzle(2, 'bag'), half = typing(old, cw.pick(old, cw.start(old), '0,0'), 'CAT'), { v: _, ...before } = half
  const g = cw.resume(now, before); assert.deepEqual(g.fill, { '1,0': 'A' }); assert.equal(g.v, 2); assert.ok(!g.done)
  assert.deepEqual(cw.resume(now, { ...g, fill: { '0,0': 'B', '1,0': 'A' } }).fill, { '0,0': 'B', '1,0': 'A' })
  const over = cw.resume(now, { ...before, done: true }); assert.ok(over.done); assert.equal(now.list.map(c => over.fill[c.k]).join(''), 'BAGCID')
  assert.deepEqual(cw.resume(now, { ...before, at: { k: '9,9', dir: 'down' } }).at, cw.start(now).at); assert.deepEqual(cw.resume(now, undefined), cw.start(now))
})

test('made crosswords connect, keep a mix of chapters and never use two words for one clue', () => {
  const usable = W.filter(canCross), listed = new Set(W.filter(onList).map(w => w.ch)), finals = usable.filter(w => onList(w) || !listed.has(w.ch)), byKey = Object.fromEntries(W.map(w => [keyOf(w), w])), counts = p => p.entries.reduce((c, e) => ({ ...c, [byKey[e.k].ch]: (c[byKey[e.k].ch] || 0) + 1 }), {})
  const even = Object.fromEntries(['1', '2', '3', '4', '5', '6', '7'].map(ch => [ch, 8])); let last = []
  for (let i = 0; i < 12; i++) {
    const p = make(finals, even, 14, { old: last }); sound(p, 13); last = p.entries.map(e => e.k)
    const c = counts(p); assert.ok(Object.keys(c).length === 7 && Math.max(...Object.values(c)) <= 4, JSON.stringify(c))
  }
  for (const want of [8, 12, 16, 20]) for (let i = 0; i < 4; i++) { const p = make(usable, { 1: 4, 2: 14, 3: 12, 4: 12, 5: 8, 6: 12, 7: 10 }, want); sound(p, want - 2); assert.ok(p.entries.length <= want && p.w <= 17 && p.h <= 23) }
  for (let i = 0; i < 6; i++) { const p = make(usable, { 2: 0, 3: 0, 4: 30, 5: 0, 6: 0, 7: 0 }, 16), t = p.entries.map(e => byKey[e.k]); assert.ok(t.every(w => w.ch === '4')); for (const a of t) for (const b of t) assert.ok(!alsoRight(a).includes(b.term), a.term + b.term) }
  sound(make(usable, { 5: 5 }, 8), 1)
  for (const ch of '1234567') sound(make(usable, { [ch]: 99 }, 10), 7)
  assert.deepEqual(make(usable, { 1: 0, 2: 0 }, 12).entries, [])
})

// Two words that cross at A:  C A T   (across)
//                               C
//                               I     (down: ACID)
//                               D
const tiny = () => cw.build({ w: 3, h: 4, entries: [{ n: 1, dir: 'across', x: 0, y: 0, k: 'cat' }, { n: 2, dir: 'down', x: 1, y: 0, k: 'acid' }] }, { cat: { term: 'Cat' }, acid: { term: 'Acid' } })
const typing = (b, g, text) => [...text].reduce((x, c) => cw.type(b, x, c), g)

test('typing in a crossword moves the way people expect', () => {
  const b = tiny(); let g = cw.start(b)
  g = cw.type(b, g, 'C'); assert.equal(g.at.k, '1,0')
  g = cw.pick(b, g, '1,0'); assert.equal(g.at.dir, 'down', 'picking the same square turns')
  g = typing(b, g, 'ACID'); assert.deepEqual(g.at, { k: '2,0', dir: 'across' }, 'a finished word goes to the next clue with a blank')
  assert.deepEqual(g.marks, {}, 'nothing says right or wrong'); assert.equal(g.done, false)
  g = cw.type(b, g, 'T'); assert.equal(g.done, true); assert.equal(g.helped, false)
  // Letters already there are skipped, then the cursor returns to the first blank.
  g = cw.pick(b, cw.start(b), '1,0'); g = cw.type(b, g, 'A'); g = cw.pick(b, g, '0,0'); g = cw.type(b, g, 'C'); assert.equal(g.at.k, '2,0')
  g = cw.pick(b, { ...cw.start(b), skip: false }, '1,0'); g = cw.type(b, g, 'A'); g = cw.pick(b, g, '0,0'); g = typing(b, g, 'CAT'); assert.deepEqual(g.fill, { '0,0': 'C', '1,0': 'A', '2,0': 'T' }, 'with skipping off, the whole word can be typed')
  g = cw.pick(b, cw.start(b), '2,0'); g = cw.type(b, g, 'T'); assert.equal(g.at.k, '0,0')
})

test('crossword arrows turn first, then move', () => {
  const b = tiny(); let g = cw.pick(b, cw.start(b), '1,0')
  g = cw.arrow(b, g, 0, 1); assert.deepEqual(g.at, { k: '1,0', dir: 'down' })
  g = cw.arrow(b, g, 0, 1); assert.deepEqual(g.at, { k: '1,1', dir: 'down' })
  assert.deepEqual(cw.arrow(b, g, 1, 0).at, g.at, 'nothing to the right')
  g = cw.nextClue(b, g, 1); assert.deepEqual(g.at, { k: '0,0', dir: 'across' }); g = cw.nextClue(b, g, -1); assert.equal(g.at.dir, 'down')
})

test('crossword backspace, check, reveal and instant check', () => {
  const b = tiny(); let g = typing(b, cw.start(b), 'CX')
  g = cw.erase(b, g); assert.equal(g.at.k, '1,0'); assert.deepEqual(g.fill, { '0,0': 'C' })
  g = cw.check(b, cw.type(b, g, 'X'), Object.keys(b.cells)); assert.deepEqual(g.marks, { '0,0': 'right', '1,0': 'wrong' })
  g = cw.type(b, cw.pick(b, g, '0,0'), 'Z'); assert.equal(g.fill['0,0'], 'C', 'a checked letter is locked')
  g = cw.reveal(b, g, ['1,0']); assert.equal(g.fill['1,0'], 'A'); assert.equal(g.marks['1,0'], 'shown'); assert.equal(g.helped, true)
  g = cw.type(b, cw.setInstant(b, cw.start(b), true), 'Q'); assert.equal(g.marks['0,0'], 'wrong')
  g = cw.setInstant(b, g, false); g = cw.type(b, cw.pick(b, g, '0,0'), 'W'); assert.equal(g.marks['0,0'], undefined)
  assert.equal(cw.reveal(b, cw.start(b), Object.keys(b.cells)).done, true)
})

test('retrying a question moves the right answer to a different letter', () => {
  for (const q of load('questions')) {
    const last = makeItem(q), next = retryItem(q, last)
    assert.equal(next.a, null)
    if (q.type === 'order') { assert.notDeepEqual(next.order, last.order); assert.deepEqual([...next.order].sort(), [0, 1, 2, 3, 4]); continue }
    if (q.type === 'match') { assert.notDeepEqual(next.order, last.order); assert.deepEqual([...next.order].sort(), [0, 1, 2, 3]); assert.ok(grade(q, [0, 1, 2, 3]).ok && !grade(q, [1, 0, 2, 3]).ok && !grade(q, null).ok); assert.ok(q.why && q.options.every(o => o.left && o.text && o.why)); continue }
    if (q.type !== 'mc' || next.typed) { assert.equal(next.order, null); continue }
    assert.deepEqual([...next.order].sort(), q.options.map((_, i) => i))
    const right = q.options.findIndex(o => o.correct)
    if (last.order && !q.inOrder) assert.notEqual(next.order.indexOf(right), last.order.indexOf(right), q.id)
  }
})

test('the vocab quiz scrambles its choices every time', () => {
  const places = new Set()
  for (let i = 0; i < 200; i++) for (const it of pickVocab(W.slice(0, 3), 3, {}, W)) if (it.options) places.add(it.options.indexOf(it.k))
  assert.equal(places.size, 4)
})

test('the logistic population always settles at the carrying capacity', () => {
  const src = fs.readFileSync(new URL('../src/pages/Sims.jsx', import.meta.url), 'utf8')
  const growth = new Function(src.slice(src.indexOf('export function growth'), src.indexOf('export function Population')).replace('export ', '') + 'return growth')()
  for (const n of [2, 20, 500, 1000]) for (const r of [.05, .3, 1]) for (const k of [100, 500, 1000]) {
    const v = growth({ n, r, k, event: 'none' }, 400).real.map(p => p[1])
    assert.ok(Math.abs(v.at(-1) - k) < 1, `${n} ${r} ${k} ends at ${v.at(-1)}`)
    assert.ok(v.every((x, i) => !i || (n <= k ? x >= v[i - 1] - 1e-9 && x <= k + 1e-9 : x <= v[i - 1] + 1e-9 && x >= k - 1e-9)), `${n} ${r} ${k} overshoots`)
  }
})

test('the periodic table has every element in the right place', () => {
  const E = Object.fromEntries(elements.map(e => [e.symbol, e]))
  assert.equal(elements.length, 118); assert.equal(Object.keys(E).length, 118)
  for (const [s, z, period, group, valence, rings] of [['H', 1, 1, 1, 1, '1'], ['He', 2, 1, 18, 2, '2'], ['C', 6, 2, 14, 4, '2 4'], ['Ne', 10, 2, 18, 8, '2 8'], ['Al', 13, 3, 13, 3, '2 8 3'], ['Cl', 17, 3, 17, 7, '2 8 7'], ['Ca', 20, 4, 2, 2, '2 8 8 2'], ['Sc', 21, 4, 3, 3, '2 8 9 2'], ['Fe', 26, 4, 8, 3, '2 8 14 2'], ['Zn', 30, 4, 12, 3, '2 8 18 2'], ['Br', 35, 4, 17, 7, '2 8 18 7'], ['Ag', 47, 5, 11, 3, '2 8 18 18 1'], ['La', 57, 6, 3, 3, '2 8 18 18 9 2'], ['Lu', 71, 6, 3, 3, '2 8 18 32 9 2'], ['Hf', 72, 6, 4, 3, '2 8 18 32 10 2'], ['Pb', 82, 6, 14, 4, '2 8 18 32 18 4'], ['U', 92, 7, 3, 3, '2 8 18 32 21 9 2'], ['Og', 118, 7, 18, 8, '2 8 18 32 32 18 8']])
    assert.deepEqual([E[s].z, E[s].period, E[s].group, E[s].valence, E[s].rings.join(' ')], [z, period, group, valence, rings], s)
  const spots = new Set(elements.map(e => `${e.period},${e.group},${e.below}`)); assert.equal(spots.size, 118)
  for (const e of elements) {
    assert.equal(e.rings.reduce((a, b) => a + b), e.z, e.name)
    if (e.symbol !== 'Pd') assert.equal(e.rings.length, e.period, e.name)
    if (e.main) assert.equal(e.rings.at(-1), e.valence, e.name)
    assert.ok(e.mass.startsWith('[') || (+e.mass >= e.z && +e.mass < e.z * 2.8), e.name)
  }
  assert.equal(new Set(findable.map(e => `${e.period},${e.valence}`)).size, findable.length)
})

test('ordering questions have one right order', () => {
  const list = Q.filter(q => q.type === 'order'); assert.equal(list.length, 5)
  for (const q of list) {
    const v = q.options.map(o => o.amount), jumps = v.slice(1).map((x, i) => x / v[i])
    assert.equal(v.length, 5); assert.ok(jumps.every(j => j >= 2 && j <= 15), q.id); assert.ok(Math.max(...jumps) / Math.min(...jumps) > 1.5, 'jumps are uneven')
    for (const o of q.options) { const [n, unit] = o.value.split(' '); assert.ok(Math.abs(+n.replaceAll(',', '') / (unit === 'ppb' ? 1000 : 1) - o.amount) < 1e-9, o.value); assert.ok(o.why) }
    assert.equal(grade(q, [0, 1, 2, 3, 4], terms).ok, true); assert.equal(grade(q, [0, 1, 3, 2, 4], terms).ok, false); assert.equal(grade(q, null, terms).ok, false); assert.equal(grade(q, [0, 1, 2, 3], terms).ok, false)
    for (let i = 0; i < 200; i++) { const o = makeItem(q).order.join(''); assert.ok(o !== '01234' && o !== '43210') }
  }
})

const short = Object.fromEntries(Q.filter(q => q.typed).map(q => [q.id, q]))
test('questions asked without their choices accept fair answers', () => {
  const right = {
    'rings-1': ['Phosphorus', 'P', 'p', 'phosphorous', 'Phosphorus (P)', ' phosphorus '], 'rings-2': ['Mg', 'magnesium', 'magnesum'], 'rings-9': ['Ca', 'calcium'], 'limiting-1': ['N', 'nitrogen', 'Nitrogen'],
    'atoms-1': ['35', '35.0', ' 35 '], 'atoms-7': ['+2', '2+', '2', '+ 2'], 'reactions-2': ['4', 'four', '4 atoms'], 'energymath-1': ['250', '250 J', '0.25 kJ', '250 joules', 'about 250'], 'energymath-3': ['420,000', '420000', '420 000 J', '4.2 x 10^5', '0.42 MJ', '420 kJ'],
    'energymath-4': ['256', '256 kJ', '0.256 MJ'], 'density-1': ['20', '20 deer per square kilometer', '20 deer/km'], 'growth-2': ['500', '498', 'around 500 beetles'], 'growth-7': ['19', 'Day 19', 'day nineteen'], 'landpollution-6': ['40', '40 ppm', '40,000 ppb'], 'energymath-14': ['2,220', '2220 kg', 'about 2,220 kilograms'], 'energymath-16': ['600', '600 kJ', '0.6 MJ'],
    'levels-1': ['community', 'a community', 'communitty'], 'factors-3': ['the hydrosphere', 'hydrosphere'], 'limits-1': ['density independent', 'density-independent factor'], 'atmosphere-2': ['CH4', 'methane'], 'levels-4': ['modeling', 'a model'],
  }
  for (const [id, list] of Object.entries(right)) for (const a of list) assert.equal(grade(short[id], a, terms).ok, true, `${id}: ${a}`)
  const wrong = { 'rings-1': ['potassium', 'N', 'Pb', 'x', ''], 'rings-9': ['C', 'Cd', 'Cs'], 'limiting-1': ['P', 'phosphorus', 'both'], 'atoms-7': ['-2', '2-', '−2'], 'atoms-1': ['3 5 or 6', '34', '350', 'thirty'], 'energymath-1': ['250 kJ', '25', '250 MJ'], 'landpollution-6': ['40 ppb', '4'], 'growth-2': ['290', '1000', '520'], 'limits-1': ['density-dependent', 'density dependent factor'], 'levels-1': ['population', 'an ecosystem'], 'rates-3': ['emigration'], 'symbiosis-1': ['mutualism'] }
  for (const [id, list] of Object.entries(wrong)) for (const a of list) assert.equal(grade(short[id], a, terms).ok, false, `${id}: ${a}`)
})
test('typing any of the choices is graded like choosing it', () => {
  assert.equal(Object.keys(short).length, 49)
  for (const q of Object.values(short)) q.options.forEach((o, i) => {
    const g = gradeShort(q, o.text, terms); assert.equal(g.ok, !!o.correct, `${q.id}: ${o.text}`)
    if (q.typed.as !== 'number' || readNumber(o.text, q.typed.unit) !== null) assert.equal(g.choice, i, `${q.id}: ${o.text}`)
  })
  const n = Array.from({ length: 4000 }, () => makeItem(short['rings-1'])).filter(i => i.typed).length
  assert.ok(n > 1050 && n < 1350, `${n} of 4000 typed`)
  assert.ok(!Array.from({ length: 200 }, () => makeItem(Q.find(q => q.type === 'mc' && !q.typed))).some(i => i.typed))
})

const BANK = { questions: Q.filter(q => q.type !== 'vocab'), words: V.filter(v => /\d/.test(v.ch) && !(v.term in TWINS)).map(v => ({ id: 'word:' + keyOf(v), ch: +v.ch, type: 'vocab' })) }
test('quizzes are pulled from the pool in proportion', () => {
  assert.deepEqual(share(10, [{ weight: 1, max: 2 }, { weight: 1, max: 100 }]), [2, 8]); assert.deepEqual(share(3, [{ weight: 0, max: 9 }, { weight: 0, max: 9 }]), [0, 0])
  const limits = poolLimits(BANK), sum = o => Object.values(o).reduce((a, b) => a + b, 0), off = Object.fromEntries(Object.keys(POOL).map(k => [k, 0]))
  assert.deepEqual(limits, { 1: 19, 2: 73, 3: 47, 4: 51, 5: 43, 6: 40, 7: 48, V: 176 }); for (const k in POOL) assert.ok(POOL[k] <= limits[k])
  assert.equal(sum(POOL), 278); assert.ok(Math.abs(POOL.V / 278 - .15) < .005); assert.ok(Math.abs(POOL[2] / POOL[3] - 66 / 54) < .01)
  let p = planPool(10, POOL, BANK); assert.equal(p.size, 278); assert.equal(p.quiz.V, 2); assert.ok(Object.values(p.quiz).every(n => n >= 1))
  assert.equal(planPool(999, limits, BANK).size, 497); assert.equal(pickFromPool(planPool(999, limits, BANK), BANK).length, 497)
  p = planPool(10, off, BANK); assert.equal(p.size, 0); assert.equal(sum(p.quiz), 0)
  p = planPool(10, { ...off, V: 30 }, BANK); assert.equal(p.size, 30); assert.equal(p.quiz.V, 10)
  p = planPool(500, { ...off, 3: 10, V: 176 }, BANK); assert.equal(p.words, BANK.words.filter(w => w.ch === 3).length); assert.ok(pickFromPool(p, BANK).every(i => i.id.startsWith('word:3/') || BANK.questions.find(q => q.id === i.id)?.ch === 3))
  p = chapterPool('4', BANK); assert.equal(p[4], 51); assert.equal(p.V, 9); assert.equal(sum(p), 60)
  // Every question can still come up, even when only part of a chapter is in the pool.
  const seen = new Set(); for (let i = 0; i < 300; i++) for (const x of pickFromPool(planPool(5, { ...off, 3: 5 }, BANK), BANK)) seen.add(x.id); assert.equal(seen.size, 47)
  for (let i = 0; i < 3000; i++) {
    const pool = Object.fromEntries(Object.keys(POOL).map(k => [k, Math.random() < .3 ? 0 : Math.floor(Math.random() * (limits[k] + 1))])), n = 1 + Math.floor(Math.random() * (i % 2 ? 450 : 15)), p = planPool(n, pool, BANK), say = JSON.stringify({ n, pool, quiz: p.quiz }), total = Math.min(n, p.size)
    assert.equal(sum(p.quiz), total, say)
    for (const k in pool) { const has = k === 'V' ? p.words : pool[k]; assert.ok(p.quiz[k] <= has && (!p.size || Math.abs(p.quiz[k] - total * has / p.size) < 1), say) }
    if (i % 10 === 0) { const quiz = pickFromPool(p, BANK); assert.equal(quiz.length, total); assert.equal(new Set(quiz.map(x => x.id)).size, total) }
  }
})

test('the numbers in each biome question fit exactly one graph', () => {
  const same = { 'Boreal forest/taiga': 'Boreal forest (taiga)', 'Tropical grassland': 'Tropical grassland (savanna)' }
  // [warmest month, coldest month, precipitation in cm by month: lowest and highest, wettest half of the year if it matters]
  const cases = { 'biomes-1': [5, -27, () => [1, 2]], 'biomes-9': [24, 10, i => i < 2 || i > 10 ? [8, 10] : i > 4 && i < 8 ? [0, 1] : null], 'biomes-10': [16, -20, () => [3, 5]], 'biomes-11': [27, 25, () => [18, 28]] }
  for (const b of load('biomes')) { assert.equal(b.temp.length, 12); for (const r of b.rain) assert.equal(r.length, 12); assert.ok(b.rain[0].every((x, i) => x <= b.rain[1][i]) && Math.max(...b.rain[1]) <= 40 && Math.min(...b.temp) - b.spread >= -40 && Math.max(...b.temp) + b.spread <= 41, b.name) }
  for (const [id, [hot, cold, rain]] of Object.entries(cases)) {
    const near = (x, y, s) => Math.abs(x - y) <= s
    const fits = load('biomes').filter(b => near(hot, Math.max(...b.temp), b.spread) && near(cold, Math.min(...b.temp), b.spread) && b.temp.every((_, i) => { const r = rain(i); return !r || (r[0] <= b.rain[1][i] && r[1] >= b.rain[0][i]) })).map(b => b.name)
    const right = Q.find(q => q.id === id).options.find(o => o.correct).text; assert.deepEqual(fits, [same[right] || right], id)
  }
})

test('a redo belongs to the quiz it came from', () => {
  const it = (id, ok, a = 1) => ({ id, a, ok }), first = { t: 1, items: [it('a', true), it('b', false), it('c', false), it('d', false, null)] }
  const redo = { t: 3, of: 1, items: [it('b', true), it('c', false), it('d', false)] }, again = { t: 5, of: 1, items: [it('c', true), it('d', false, null)] }, other = { t: 4, items: [it('a', true)] }, lost = { t: 2, of: 99, items: [it('a', true)] }
  assert.deepEqual(standing(first).rows.map(r => r.state), ['right', 'missed', 'missed', 'skipped']); assert.equal(standing(first).tried, 0)
  const list = withRedos([again, other, redo, lost, first]); assert.deepEqual(list.map(z => [z.t, z.redos.map(r => r.t)]), [[4, []], [2, []], [1, [3, 5]]])
  let s = standing({ ...first, redos: [redo] }); assert.deepEqual([s.before, s.now, s.fixed, s.tried], [1, 2, 1, 3]); assert.deepEqual(s.rows.map(r => r.state), ['right', 'fixed', 'still', 'still'])
  s = standing(list[2]); assert.deepEqual([s.before, s.now, s.fixed, s.tried], [1, 3, 1, 2]); assert.deepEqual(s.rows.map(r => r.state), ['right', 'fixed', 'fixed', 'still'])
  assert.deepEqual(newest([again, other, redo, first], 1).map(z => z.t), [4]); assert.deepEqual(newest([again, redo, first], 1).map(z => z.t), [5, 3, 1])
})

test('choices that are labels stay in order', () => {
  const label = /^(\w+) ([A-Z]|\d+)$/, labels = Q.filter(q => q.type === 'mc' && q.options.every(o => label.test(o.text) && !/^Day| J$/.test(o.text)) && q.options.some(o => !/^\d/.test(o.text)) && new Set(q.options.map(o => o.text.split(' ')[0])).size === 1 && !q.typed)
  assert.equal(labels.length, 7); for (const q of labels) assert.ok(q.inOrder, q.id)
  for (const q of Q.filter(q => q.inOrder)) for (let i = 0; i < 20; i++) { const names = makeItem(q).order.map(n => q.options[n].text), again = retryItem(q, makeItem(q)).order.map(n => q.options[n].text); assert.deepEqual(names, [...names].sort()); assert.deepEqual(again, names) }
  assert.deepEqual(makeItem(Q.find(q => q.id === 'rates-2')).order.map(n => Q.find(q => q.id === 'rates-2').options[n].text), ['Population 1', 'Population 2', 'Population 3', 'Population 4'])
})

test('every vocab question has an example that names the word and says why it fits', () => {
  const stem = s => s.toLowerCase().slice(0, 5)
  for (const v of V.filter(v => /\d/.test(v.ch))) {
    assert.ok(v.ex && /[.!]$/.test(v.ex), v.term)
    assert.ok(plain(v).split('/').some(t => v.ex.toLowerCase().includes(stem(t.split(' ')[0]))), `${v.term}: ${v.ex}`)
    assert.match(v.ex, /because/, v.term)
  }
  for (const q of Q.filter(q => q.type === 'vocab')) assert.match(q.why, /because/, q.id)
})

test('consumer and heterotroph are both right, and so are producer and autotroph', () => {
  const right = (term, a) => { const w = V.find(v => v.term === term); return gradeTyped({ answers: [plain(w), ...alsoRight(w)], confused: [] }, a, terms).ok }
  for (const t of ['Heterotroph', 'Consumer']) { for (const a of ['consumer', 'Heterotrophs']) assert.ok(right(t, a), t + a); assert.ok(!right(t, 'producer')) }
  for (const t of ['Autotroph', 'Primary producer']) { for (const a of ['producer', 'primary producer', 'autotroph']) assert.ok(right(t, a), t + a); assert.ok(!right(t, 'consumer')) }
  const q = Q.find(q => q.id === 'producers-5'); for (const a of ['consumer', 'heterotroph']) assert.ok(gradeTyped(q, a, terms).ok)
})

test('clearing weak spots keeps the score, and a new miss brings one back', () => {
  const ids = Q.filter(q => q.skill === 'ph').map(q => q.id), ph = (list, since) => skillStats(K, Q, list, since).find(s => s.id === 'ph')
  const old = [{ id: ids[0], ok: false, t: 5 }, { id: ids[1], ok: true, t: 5 }]
  assert.equal(ph(old).weak, true); assert.deepEqual([ph(old, 5).weak, ph(old, 5).tries, ph(old, 5).right], [false, 2, 1])
  assert.equal(ph([...old, { id: ids[2], ok: true, t: 6 }], 5).weak, false); assert.equal(ph([...old, { id: ids[2], ok: false, t: 6 }], 5).weak, true)
})

test('the species simulator shows each relationship the right way around', () => {
  const mean = p => p.reduce((n, x) => n + x[1], 0) / p.length, end = (kind, start = KINDS[kind].start) => run({ kind, start }).pts.map(mean), alone = kind => { const [a, b] = KINDS[kind].start; return [end(kind, [a, 0])[0], end(kind, [0, b])[1]] }
  const sign = { 'Benefits': 1, 'Harmed': -1, 'Not affected': 0 }
  for (const [kind, k] of Object.entries(KINDS)) { const both = end(kind), one = alone(kind); k.effects.forEach((e, i) => assert.equal(Math.round(both[i] - one[i]) && Math.sign(both[i] - one[i]), sign[e], `${kind} ${k.names[i]}`)) }
  assert.ok(run({ kind: 'competition', start: [15, 60] }).gone[1] > 5)
  // Predators peak after prey, and the cycle keeps going.
  const [hares, lynx] = run({ kind: 'predation', start: [40, 12] }).pts, peak = (p, a, b) => p.filter(x => x[0] >= a && x[0] <= b).reduce((m, x) => x[1] > m[1] ? x : m)
  for (const [a, b] of [[12, 24], [27, 40], [41, 54]]) { const h = peak(hares, a, b), l = peak(lynx, h[0], h[0] + 8); assert.ok(l[0] > h[0] && l[0] < h[0] + 7 && h[1] > 40, `${h} ${l}`) }
})

test('only density-dependent factors depend on crowding in the species simulator', () => {
  const hit = (year, more) => run({ kind: 'mutualism', start: [10, 15], ...more(year) }).hits[0]
  for (const dep of Object.keys(DEPENDENT)) { const f = y => ({ dep, depYear: y, who: 0 }); assert.ok(hit(40, f).share > hit(2, f).share + .4, dep) }
  for (const ind of Object.keys(INDEPENDENT)) { const f = y => ({ ind, indYear: y }); assert.equal(hit(40, f).share, hit(2, f).share); assert.equal(run({ kind: 'mutualism', start: [10, 15], ...f(9) }).hits.length, 2) }
  // No setting gives broken numbers.
  for (const [kind, k] of Object.entries(KINDS)) for (const a of [0, 1, 20, k.most[0]]) for (const b of [0, 1, 20, k.most[1]]) for (const [dep, ind] of [['', ''], ['disease', 'fire'], ['food', 'freeze']]) for (const y of [1, 30, 55]) {
    const r = run({ kind, start: [a, b], dep, depYear: y, who: 1, ind, indYear: y })
    assert.ok(r.pts.flat().every(p => Number.isFinite(p[1]) && p[1] >= 0 && p[1] < 250), `${kind} ${a} ${b}`); if (!a) assert.equal(r.end[0], 0); if (!b) assert.equal(r.end[1], 0)
  }
})

test('two right answers in practice clear a weak spot, even before the quiz is finished', () => {
  const skills = [{ id: 's' }], qs = ['a', 'b', 'c', 'd'].map(id => ({ id, skill: 's' })), weak = list => skillStats(skills, qs, list)[0].weak
  const practice = [{ id: 'b', ok: true, t: 20 }, { id: 'c', ok: true, t: 30 }], miss = { id: 'a', ok: false, t: 90, when: 10 }
  assert.ok(!weak([...practice, miss]), 'missed first, then practiced twice'); assert.ok(weak([practice[0], miss])); assert.ok(weak([...practice, { ...miss, when: 40 }]), 'missed again after')
  assert.ok(weak([...practice, { id: 'a', ok: false, t: 90 }]), 'a quiz marked only at the end counts from the end')
  assert.deepEqual(clearedBy(skills, qs, [practice[0], miss], [practice[1]]), ['s']); assert.deepEqual(clearedBy(skills, qs, [miss], [practice[0]]), []); assert.deepEqual(clearedBy(skills, qs, practice, [miss]), [])
})

test('right answers in the study guides are spread evenly', () => {
  const spots = {}, add = (n, i) => { (spots[n] ||= Array(n).fill(0))[i]++ }
  for (const a of guides.flatMap(g => g.lessons.flatMap(l => l.b))) {
    if (a.t === 'pick') add(a.options.length, mixed(a.options.map((_, i) => i), a.ref).findIndex(i => a.options[i].ok))
    let n = -1; if (a.t === 'fill') for (const p of a.lines.flat()) if (p.o) { n++; const m = mixed(p.o, a.ref + n); assert.deepEqual([...m].sort(), [...p.o].sort()); add(p.o.length, m.indexOf(p.o[0])) }
  }
  for (const s of Object.values(spots)) { const all = s.reduce((a, b) => a + b); for (const n of s) assert.ok(n / all > .7 / s.length && n / all < 1.35 / s.length, JSON.stringify(spots)) }
})

test('right meanings in the vocab quiz are spread evenly', () => {
  const at = [0, 0, 0, 0]; for (let i = 0; i < 400; i++) for (const q of pickVocab(W, 30, {}, W)) if (q.options) at[q.options.indexOf(q.k)]++
  for (const n of at) assert.ok(Math.abs(n - 1000) < 150, String(at))
})

test('similar questions share the same idea first, then the topic', () => {
  const ideas = JSON.parse(fs.readFileSync(new URL('../src/data/ideas.json', import.meta.url), 'utf8')), all = ideas.flat()
  assert.equal(new Set(all).size, all.length); assert.deepEqual([...all].sort(), Q.map(q => q.id).sort(), 'every question is in one group')
  for (const g of ideas) {
    const skills = new Set(g.map(id => Q.find(q => q.id === id).skill)); assert.equal(skills.size, 1, String(g))
    const q = Q.find(x => x.id === g[0]), seen = [q.id], n = Q.filter(x => x.skill === q.skill).length
    for (let i = 1; i < n; i++) { const s = similar(Q, q, seen, ideas); assert.equal(s.skill, q.skill); assert.equal(g.includes(s.id), i < g.length, q.id); assert.ok(!seen.includes(s.id)); seen.push(s.id) }
  }
})

test('games deal fair cards and always have enough questions', () => {
  const by = Object.fromEntries(W.map(w => [keyOf(w), w]))
  for (const ch of ['1', '2', '3', '4', '5', '6', '7']) {
    const pool = W.filter(w => w.ch === ch), deck = speedDeck(pool, W), yes = deck.filter(c => c.k === c.d).length
    assert.equal(yes, Math.ceil(deck.length / 2)); assert.equal(new Set(deck.map(c => c.k)).size, deck.length); for (const c of deck) assert.ok(c.k === c.d || by[c.k].def !== by[c.d].def)
    const ids = climbList(Q.filter(q => String(q.ch) === ch), 11); assert.equal(new Set(ids).size, 11, 'chapter ' + ch); assert.ok(ids.every(id => Q.find(q => q.id === id).type === 'mc'))
  }
  for (const w of W) { const c = tiles(w).flat(); assert.ok(c.filter(isLetter).length > 1, w.term); assert.ok(c.every(x => /[A-Z/-]/.test(x)), w.term) }
})

test('a mixed-up word is recognized and explained', () => {
  const by = Object.fromEntries(W.map(w => [w.term, w])); for (const [a, b, say] of MIX) { assert.ok(by[a], a); assert.ok(by[b], b); assert.ok(say.length > 40); assert.equal(differ(by[a], by[b]), say); assert.equal(differ(by[b], by[a]), say) }
  assert.equal(new Set(MIX.map(m => m.slice(0, 2).sort().join())).size, MIX.length)
  assert.equal(meant('atomic mass', W).term, 'Atomic mass'); assert.equal(meant('Atomic Mas', W).term, 'Atomic mass'); assert.equal(meant('emmigration', W).term, 'Emigration'); assert.equal(meant('banana', W), undefined); assert.equal(meant('', W), undefined)
  assert.match(differ(by.Consumer, by.Autotroph), /Heterotrophs/); assert.equal(differ(by.Consumer, by.Heterotroph), undefined)
  for (const w of W) assert.equal(meant(w.term.replace(/\s*\(.*\)/, ''), W).def, w.def, w.term)
})

test('the energy math answers are worked out correctly', () => {
  const up = (n, pct, steps) => Math.round(n * (pct / 100) ** steps * 1e6) / 1e6, down = (n, pct, steps) => Math.round(n / (pct / 100) ** steps * 1e6) / 1e6, corn = 90000
  const want = {
    1: up(250000, 10, 3), 2: down(3, 10, 3) / 1000, 3: up(4.2e6, 10, 1), 6: up(72000, 10, 1), 8: down(900, 10, 2), 9: up(600, 10, 1), 11: 45000 - up(45000, 10, 1),
    4: up(40000, 8, 2), 13: up(50000, 20, 3), 15: up(5000, 12, 1), 16: down(30, 5, 1),
    5: up(corn, 10, 1) - up(corn, 10, 2), 7: up(860000, 10, 3), 10: down(4, 10, 3), 14: up(20000, 10, 1) + up(20000, 10, 2) + up(20000, 10, 3),
  }
  for (const [n, x] of Object.entries(want)) { const q = Q.find(q => q.id === 'energymath-' + n), num = o => parseFloat(o.text.replace(/,/g, '')); assert.equal(num(q.options.find(o => o.correct)), x, q.id); assert.equal(new Set(q.options.map(num)).size, 4, q.id) }
  assert.equal(up(2e6, 10, 3), 2000); assert.equal(Q.filter(q => q.skill === 'energymath').length, 16)
})

test('lab and microscope questions are complete and stay out of the quiz bank', () => {
  const L = load('lab'); assert.equal(new Set([...Q, ...L].map(q => q.id)).size, Q.length + L.length); const at = [0, 0, 0, 0]
  for (const q of L) { assert.equal(q.options.length, 4, q.id); assert.equal(q.options.filter(o => o.correct).length, 1); at[q.options.findIndex(o => o.correct)]++; for (const o of q.options) assert.ok(o.correct ? o.why : o.tempting && o.wrong, q.id); assert.match(q.ch, /[ML]/) }
  assert.ok(Math.max(...at) - Math.min(...at) <= 1); assert.ok(!Q.some(q => /\D/.test(q.ch)))
  const refs = G.flatMap(g => g.lessons.flatMap(l => l.b)).filter(b => b.ref).map(b => b.ref); assert.equal(new Set(refs).size, refs.length)
})

test('a plant uses water for misses and hints and gets some back for a run', () => {
  const need = [...'FROGS'], m = (s, hint) => [...s].map(c => ({ c, hint }))
  assert.deepEqual((({ water, perfect, won, over }) => ({ water, perfect, won, over }))(tend(need, m('FROGS'))), { water: 6, perfect: true, won: true, over: true })
  let t = tend(need, m('XFROG')); assert.equal(t.water, 6); assert.ok(t.gift && !t.perfect && !t.over)
  t = tend(need, [...m('F', true), ...m('ROGS')]); assert.equal(t.water, 5); assert.ok(t.won && !t.perfect)
  t = tend(need, m('XYZQWV')); assert.equal(t.water, 0); assert.ok(t.over && !t.won); assert.equal(tend(need, []).over, false)
})
test('the speed round pays more for a streak', () => {
  assert.deepEqual([1, 4, 5, 9, 10, 30].map(times), [1, 1, 2, 2, 3, 3]); const log = s => [...s].map(c => ({ ok: c === '1' }))
  assert.equal(points(log('11111')), 60); assert.equal(points(log('1111011111')), 100); assert.equal(points(log('1111111111')), 170); assert.equal(points([]), 0)
})

test('the class list is the default and the main words cover every chapter', () => {
  const main = W.filter(w => /\d/.test(w.ch) && (onList(w) || '67'.includes(w.ch)))
  assert.deepEqual([...new Set(main.map(w => w.ch))].sort(), [...'1234567']); assert.ok(W.filter(w => w.final).every(w => !onList(w)), 'study guide words are extra')
})
