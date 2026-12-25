import { elements, findable } from '../shared/elements.js'
import * as cw from '../shared/crossword.js'
import { calculate } from '../shared/calc.js'
import { alsoRight, gradeVocab, keyOf, letters, pickVocab, plain } from '../shared/vocab.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { gradeTyped, grade, normalize } from '../shared/grade.js'
import { makeItem, pickQuiz, retryItem, similar, skillStats } from '../shared/quiz.js'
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
  assert.ok(Q.length >= 215)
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

const S = JSON.parse(fs.readFileSync(new URL('../src/data/science.json', import.meta.url), 'utf8')), W = [...S, ...V.filter(v => v.ch !== 'M')], T = W.map(w => w.term)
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

test('crosswords are laid out correctly', () => {
  assert.equal(X.length, 8)
  for (const p of X) {
    const at = {}, seen = new Set(p.entries.map(e => e.k))
    assert.equal(seen.size, p.entries.length); assert.ok(p.entries.length >= 11, p.title)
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
    if (q.type !== 'mc') { assert.equal(next.order, null); continue }
    assert.deepEqual([...next.order].sort(), q.options.map((_, i) => i))
    const right = q.options.findIndex(o => o.correct)
    assert.notEqual(next.order.indexOf(right), last.order.indexOf(right), q.id)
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
