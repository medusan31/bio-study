import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { gradeTyped, grade, normalize } from '../shared/grade.js'
import { pickQuiz, similar, skillStats } from '../shared/quiz.js'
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
  assert.equal(new Set(Q.map(q => q.id)).size, 180)
  for (const k of K) assert.equal(Q.filter(q => q.skill === k.id).length, 5, k.id)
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
  for (let i = 0; i < 4; i++) { const s = similar(Q, q, avoid); assert.equal(s.skill, q.skill); assert.ok(!avoid.includes(s.id)); avoid.push(s.id) }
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
