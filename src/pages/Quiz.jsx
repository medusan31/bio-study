import { useEffect, useMemo, useRef, useState } from 'react'
import { grade } from '../../shared/grade.js'
import { MIX, message, pickMix, pickQuiz, planMix, retryItem, shuffle, skillStats } from '../../shared/quiz.js'
import { allQuestions, allSkills, chapters, lessonHash, mainQuestions, question, skill, terms, wordQuestions } from '../data.js'
import { local, useStore } from '../store.jsx'
import { CalculatorButton } from '../parts/Calculator.jsx'
import { TableButton } from '../parts/Elements.jsx'
import { Ask, Explained, Similar } from '../parts/Question.jsx'

const DRAFT = 'biology-quiz'
const readDraft = who => { const d = local.get(DRAFT, null); return d && d.who === who && Array.isArray(d.items) && d.items.length && d.items.every(i => question[i.id]) ? d : null }

// The periodic table is offered on questions about atoms, elements and bonds.
const usesTable = id => ['atoms', 'rings', 'bonds'].includes(question[id].skill) || id === 'carbon-1'

export function useWeak() {
  const { state } = useStore()
  return useMemo(() => skillStats(allSkills, allQuestions, state.attempts), [state.attempts])
}

export default function Quiz({ chapter, weakOnly, fresh }) {
  const { state, addQuiz } = useStore(), stats = useWeak(), weak = useMemo(() => stats.filter(s => s.weak), [stats]), who = state.user?.uid || ''
  const [run, setRun] = useState(() => chapter || weakOnly || fresh ? null : readDraft(who)), old = useRef(readDraft(who))
  useEffect(() => { if (run) local.set(DRAFT, { ...run, who }) }, [run, who])
  const finish = async items => { local.set(DRAFT, null); const z = await addQuiz(items); location.hash = 'review-' + z.t }
  if (run) return <Run run={run} setRun={setRun} finish={finish} quit={() => { local.set(DRAFT, null); old.current = null; setRun(null) }} />
  return <Setup key={(chapter || '') + weakOnly} chapter={chapter} weakOnly={weakOnly && weak.length > 0} weak={weak} attempts={state.attempts} old={old.current} resume={() => setRun(old.current)} start={(pick, instant) => setRun({ items: pick(state.attempts), at: 0, instant, checked: [] })} />
}

const BANK = { questions: mainQuestions, words: wordQuestions }, KEYS = Object.keys(MIX)
const readMix = () => { const m = local.get('biology-mix', null); return m && KEYS.every(k => Number.isInteger(m[k]) && m[k] >= 0 && m[k] <= 100) ? m : MIX }
const some = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

/** A slider with a line at its default. It catches on the default when dragged close to it. */
function MixSlider({ name, value, usual, count, onChange }) {
  const move = v => onChange(Math.abs(v - usual) <= 2 && Math.abs(v - value) > 1 ? usual : v)
  return <label className={'mix' + (value ? '' : ' off')}><span><span>{name}</span><b>{value ? some(count, 'question') : 'Off'}</b></span>
    <span className="rail" style={{ '--usual': usual / 100 }}><input type="range" min="0" max="100" value={value} aria-valuetext={value ? `${value}, ${some(count, 'question')}` : 'Off'} onChange={e => move(+e.target.value)} /></span></label>
}

// A lesson can have 25 words, so a weak spot in vocab brings up to 5 of them, missed ones first.
function weakQuestions(ids, attempts) {
  const last = Object.fromEntries(attempts.map(a => [a.id, a.ok])), missed = q => last[q.id] === false ? 0 : 1
  return ids.flatMap(id => { const all = allQuestions.filter(q => q.skill === id); return id.startsWith('word:') ? shuffle(all).sort((a, b) => missed(a) - missed(b)).slice(0, 5) : all })
}

function Setup({ chapter, weakOnly, weak, start, old, resume, attempts }) {
  const [from, setFrom] = useState(weakOnly ? 'weak' : 'mix'), [want, setWant] = useState('10'), [instant, setInstant] = useState(() => local.get('biology-instant', false))
  const [mix, setMixOnly] = useState(() => chapter ? { ...Object.fromEntries(KEYS.map(k => [k, 0])), [chapter]: MIX[chapter], V: MIX.V } : readMix()), [open, setOpen] = useState(false), [ties] = useState(() => shuffle(chapters.map(c => c.id)))
  // A quiz opened for one chapter starts with only that chapter, which shouldn't replace the student's usual mix.
  const setMix = m => { setMixOnly(m); if (!chapter) local.set('biology-mix', m) }
  const ids = weak.map(w => w.id), weakPool = useMemo(() => weakQuestions(ids, attempts), [weak, attempts]), isWeak = from === 'weak', asked = Math.max(1, Math.round(+want) || 1)
  const plan = planMix(asked, mix, BANK, ties), max = isWeak ? weakPool.length : plan.max, n = Math.min(max, asked), presets = [...new Set([5, 10, 20, 40, max])].filter(x => x <= max && x > 0)
  const usual = KEYS.every(k => mix[k] === MIX[k])
  return <main className="w narrow"><h1>Set up a quiz</h1>
    {old && <p className="notice">You have an unfinished quiz. <button className="link" onClick={resume}>Continue it</button></p>}
    <fieldset><legend>Questions from</legend><div className="bins big"><button aria-pressed={!isWeak} className={isWeak ? '' : 'on'} onClick={() => setFrom('mix')}>A mix of chapters</button><button aria-pressed={isWeak} className={isWeak ? 'on' : ''} disabled={!weak.length} onClick={() => setFrom('weak')}>My weak spots ({weak.length})</button></div>
      {!weak.length && <p className="hint">Weak spots appear here after you miss a question.</p>}</fieldset>
    {isWeak && <ul className="plain">{weak.map(w => <li key={w.id}>{w.name}</li>)}</ul>}
    {max > 0 && <fieldset><legend>How many questions?</legend><div className="bins big">{presets.map(p => <button key={p} aria-pressed={n === p} className={n === p ? 'on' : ''} onClick={() => setWant(String(p))}>{p === max ? `All ${p}` : p}</button>)}
      <label className="num">or type a number<input type="number" inputMode="numeric" min="1" max={max} value={want} onChange={e => setWant(e.target.value)} onBlur={() => setWant(String(n))} /></label></div></fieldset>}
    {!isWeak && <fieldset><legend>What's in it</legend>
      <ul className="inside">{chapters.filter(c => plan.chapters[c.id]).map(c => <li key={c.id}>Chapter {c.id}: <b>{plan.chapters[c.id]}</b></li>)}{plan.vocab > 0 && <li>Vocab: <b>{plan.vocab}</b></li>}{!plan.total && <li>Nothing yet. Every slider is at 0.</li>}</ul>
      <div className="btns"><button className="btn alt" aria-expanded={open} aria-controls="mix" onClick={() => setOpen(!open)}>{open ? 'Hide sliders' : 'Customize mix'}</button>{(open || !usual) && <button className="btn alt" disabled={usual} onClick={() => setMix(MIX)}>Reset to defaults</button>}</div>
      {open && <div id="mix"><p className="hint">Slide right for more and left for less. 0 turns it off. <span className="key" /> marks the default.</p>
        {chapters.map(c => <MixSlider key={c.id} name={`${c.id}. ${c.title}`} value={mix[c.id]} usual={MIX[c.id]} count={plan.chapters[c.id]} onChange={v => setMix({ ...mix, [c.id]: v })} />)}
        <MixSlider name="Vocab, where you type the word" value={mix.V} usual={MIX.V} count={plan.vocab} onChange={v => setMix({ ...mix, V: v })} />
        <p className="hint">Vocab words come from the chapters that are on. If every chapter is off, they come from all six.</p></div>}
      {plan.short && <p className="hint" role="status">Part of this mix ran out of questions, so the rest come from the other parts.</p>}</fieldset>}
    <label className="ck"><input type="checkbox" checked={instant} onChange={e => { setInstant(e.target.checked); local.set('biology-instant', e.target.checked) }} /><span>Show the answer and explanations after each question</span></label>
    <button className="btn go" disabled={!n} onClick={() => start(seen => isWeak ? pickQuiz(weakPool, n, seen) : pickMix(plan, BANK, seen), instant)}>{n ? `Start ${some(n, 'question')}` : 'Turn on at least one slider'}</button></main>
}

function Run({ run, setRun, finish, quit }) {
  const { items, at, instant, checked } = run, item = items[at], q = question[item.id], isChecked = checked.includes(at), last = at === items.length - 1
  const [ask, setAsk] = useState(''), top = useRef(), first = useRef(true)
  useEffect(() => { if (first.current) { first.current = false; return } top.current?.focus({ preventScroll: true }); scrollTo(0, 0) }, [at])
  const set = (a, part) => { setAsk(''); setRun({ ...run, items: items.map((x, i) => i === at ? { ...x, a, part } : x) }) }
  const go = i => { setAsk(''); setRun({ ...run, at: i }) }
  const blank = items.filter(i => i.a === null).length, skipped = items.slice(0, at).filter(i => i.a === null).length
  const end = () => blank && ask !== 'end' ? setAsk('end') : finish(items)
  const check = () => setRun({ ...run, checked: [...checked, at] })
  const ok = isChecked && grade(q, item.a, terms).ok
  return <main className="w narrow"><div className="bar" ref={top} tabIndex="-1"><span>Question {at + 1} of {items.length}</span><button className="link" onClick={() => setAsk(ask === 'quit' ? '' : 'quit')}>Quit</button></div>
    <div className="track" aria-hidden="true"><i style={{ width: `${100 * (at + 1) / items.length}%` }} /></div>
    {skipped > 0 && <p className="skipped">You skipped {skipped} question{skipped === 1 ? '' : 's'}. <button className="link" onClick={() => go(items.findIndex(i => i.a === null))}>Go back to {skipped === 1 ? 'it' : 'the first one'}</button></p>}
    {ask === 'quit' && <div className="notice"><p>Quit this quiz? These answers won't be saved.</p><div className="btns"><button className="btn" onClick={() => setAsk('')}>Keep going</button><button className="btn alt" onClick={quit}>Quit</button></div></div>}
    <p className="meta">Chapter {q.ch}: {skill[q.skill].name}</p>
    {isChecked ? <><p className={'verdict ' + (ok ? 'good' : 'bad')} role="status">{ok ? 'Correct' : 'Not quite'}</p><Explained item={item} ok={ok} />{!ok && <Similar key={item.id} q={q} used={items.map(i => i.id)} link />}</> : <Ask item={item} onChange={set} onEnter={instant ? check : last ? end : () => go(at + 1)} />}
    {ask === 'end' && <div className="notice" role="alert"><p>{blank} question{blank === 1 ? ' has' : 's have'} no answer. {blank === 1 ? 'It counts' : 'They count'} as wrong in your score.</p><div className="btns"><button className="btn" onClick={() => go(items.findIndex(i => i.a === null))}>Go to the first one</button><button className="btn alt" onClick={() => finish(items)}>Finish anyway</button></div></div>}
    <div className="btns foot">{at > 0 && <button className="btn alt" onClick={() => go(at - 1)}>Previous</button>}
      {instant && !isChecked && item.a !== null ? <button className="btn" onClick={check}>Check answer</button> : last ? <button className="btn" onClick={end}>Finish quiz</button> : <button className={'btn' + (item.a === null ? ' alt' : '')} onClick={() => go(at + 1)}>{item.a === null ? 'Skip' : 'Next'}</button>}
      <span className="helpers">{usesTable(item.id) && <TableButton key={item.id} about={q.q} />}<CalculatorButton /></span></div></main>
}

export function Ring({ pct }) {
  const r = 70, c = 2 * Math.PI * r, [p, set] = useState(0)
  useEffect(() => { const f = requestAnimationFrame(() => requestAnimationFrame(() => set(pct))); return () => cancelAnimationFrame(f) }, [pct])
  return <svg className="ring" viewBox="0 0 170 170" role="img" aria-label={`${pct}%`}><circle cx="85" cy="85" r={r} fill="none" stroke="var(--tint)" strokeWidth="16" /><circle cx="85" cy="85" r={r} fill="none" stroke="var(--act)" strokeWidth="16" strokeLinecap={pct ? 'round' : 'butt'} strokeDasharray={c} strokeDashoffset={c * (1 - p / 100)} transform="rotate(-90 85 85)" className="sweep" /><text x="85" y="98" textAnchor="middle" fontSize="38" fontWeight="800" fill="var(--ink)">{pct}%</text></svg>
}

export function Review({ t }) {
  const { state } = useStore(), quiz = state.quizzes.find(z => String(z.t) === t), items = quiz?.items.filter(i => question[i.id]) || [], [all, setShow] = useState('all')
  if (!items.length) return <main className="w narrow"><h1>That quiz isn't here</h1><p>It may be on another account or older than your last 60 quizzes.</p><a className="btn" href="#quiz">Start a new quiz</a></main>
  const right = items.filter(i => i.ok).length, pct = Math.round(100 * right / items.length), missed = items.filter(i => !i.ok)
  const used = items.map(i => i.id), byCh = chapters.map(c => { const x = items.filter(i => String(question[i.id].ch) === c.id); return { c, n: x.length, k: x.filter(i => i.ok).length } }).filter(x => x.n)
  const retry = () => { local.set(DRAFT, { who: state.user?.uid || '', items: missed.map(i => retryItem(question[i.id], i)), at: 0, instant: local.get('biology-instant', false), checked: [] }); location.hash = 'quiz' }
  return <main className="w narrow"><section className="score"><Ring pct={pct} /><div><h1>{message(right === items.length ? 100 : Math.min(pct, 99))}</h1><p className="lead">{right} of {items.length} correct</p><div className="btns">{missed.length > 0 && <button className="btn" onClick={retry}>Retry missed questions</button>}<a className="btn alt" href="#quiz-new">New quiz</a></div></div></section>
    {byCh.length > 1 && <section className="bars" aria-label="Score by chapter">{byCh.map(({ c, n, k }) => <div key={c.id}><span>{c.id}. {c.title}</span><div className="track"><i style={{ width: `${100 * k / n}%` }} /></div><b>{k}/{n}</b></div>)}</section>}
    <div className="bar"><h2>Review</h2><div className="bins"><button className={all === 'all' ? 'on' : ''} aria-pressed={all === 'all'} onClick={() => setShow('all')}>All ({items.length})</button><button className={all === 'missed' ? 'on' : ''} aria-pressed={all === 'missed'} disabled={!missed.length} onClick={() => setShow('missed')}>Missed ({missed.length})</button></div></div>
    <div className="helpers">{items.some(i => usesTable(i.id)) && <TableButton />}<CalculatorButton /></div>
    {items.map((it, n) => (all === 'all' || !it.ok) && <article className="q" key={it.id}><p className="meta">Question {n + 1}. {skill[question[it.id].skill].name}</p><p className={'verdict ' + (it.ok ? 'good' : 'bad')}>{it.ok ? 'Correct' : it.a === null ? 'No answer' : 'Not quite'}</p><Explained item={it} ok={it.ok} as="h3" /><div className="btns"><Similar q={question[it.id]} used={used} link={it.ok} />{!it.ok && <a className="btn alt" href={'#' + lessonHash(skill[question[it.id].skill].lesson)}>Read this in the study guide</a>}</div></article>)}
  </main>
}
