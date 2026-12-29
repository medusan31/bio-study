import { useEffect, useMemo, useRef, useState } from 'react'
import { grade } from '../../shared/grade.js'
import { POOL, chapterPool, message, pickFromPool, pickQuiz, planPool, poolLimits, retryItem, shuffle, skillStats, standing, withRedos } from '../../shared/quiz.js'
import { allQuestions, allSkills, askable, chapters, lessonHash, mainQuestions, question, skill, terms, wordQuestions } from '../data.js'
import { local, useStore, WEAK_CLEARED } from '../store.jsx'
import { CalculatorButton } from '../parts/Calculator.jsx'
import { BiomeButton } from '../parts/Biomes.jsx'
import { TableButton } from '../parts/Elements.jsx'
import { Ask, Explained, Similar } from '../parts/Question.jsx'

const DRAFT = 'biology-quiz'
const readDraft = who => { const d = local.get(DRAFT, null); return d && d.who === who && Array.isArray(d.items) && d.items.length && d.items.every(i => question[i.id]) ? d : null }

// The periodic table is offered on questions about atoms, elements and bonds.
const usesTable = id => ['atoms', 'rings', 'bonds'].includes(question[id].skill) || id === 'carbon-1'
const usesBiomes = id => ['biomes-1', 'biomes-3', 'biomes-4', 'biomes-9', 'biomes-10', 'biomes-11'].includes(id)

export function useWeak() {
  const { state } = useStore(), since = state.guide[WEAK_CLEARED]
  return useMemo(() => skillStats(allSkills, allQuestions, state.attempts, since), [state.attempts, since])
}

export default function Quiz({ chapter, weakOnly, fresh }) {
  const { state, addQuiz } = useStore(), stats = useWeak(), weak = useMemo(() => stats.filter(s => s.weak), [stats]), who = state.user?.uid || ''
  const [run, setRun] = useState(() => chapter || weakOnly || fresh ? null : readDraft(who)), old = useRef(readDraft(who))
  useEffect(() => { if (run) local.set(DRAFT, { ...run, who }) }, [run, who])
  const finish = async items => { local.set(DRAFT, null); const z = await addQuiz(items, run.of); location.hash = 'review-' + (z.of || z.t) }
  if (run) return <Run run={run} setRun={setRun} finish={finish} quit={() => { local.set(DRAFT, null); old.current = null; setRun(null) }} />
  return <Setup key={(chapter || '') + weakOnly} chapter={chapter} weakOnly={weakOnly && weak.length > 0} weak={weak} attempts={state.attempts} old={old.current} resume={() => setRun(old.current)} start={(pick, instant) => setRun({ items: pick(state.attempts), at: 0, instant, checked: [] })} />
}

const BANK = { questions: mainQuestions, words: wordQuestions }, LIMITS = poolLimits(BANK), KEYS = Object.keys(POOL)
const readPool = () => { const p = local.get('biology-pool', null); return p && KEYS.every(k => Number.isInteger(p[k]) && p[k] >= 0 && p[k] <= LIMITS[k]) ? p : POOL }
const some = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

/** A slider for how many questions go into the pool, with a line at its default. It catches on the default when dragged close to it. */
export function PoolSlider({ name, usual, max, value, onChange }) {
  const move = v => onChange(Math.abs(v - usual) <= 1 && Math.abs(v - value) > 1 ? usual : v)
  return <label className={'mix' + (value ? '' : ' off')}><span><span>{name}</span><b>{value} of {max}</b></span>
    <span className="rail" style={{ '--usual': usual / max }}><input type="range" min="0" max={max} value={value} aria-valuetext={`${value} of ${max}`} onChange={e => move(+e.target.value)} /></span></label>
}

// A lesson can have 25 words, so a weak spot in vocab brings up to 5 of them, missed ones first.
function weakQuestions(ids, attempts) {
  const last = Object.fromEntries(attempts.map(a => [a.id, a.ok])), missed = q => last[q.id] === false ? 0 : 1
  return ids.flatMap(id => { const all = askable.filter(q => q.skill === id); return id.startsWith('word:') ? shuffle(all).sort((a, b) => missed(a) - missed(b)).slice(0, 5) : all })
}

function Setup({ chapter, weakOnly, weak, start, old, resume, attempts }) {
  const [from, setFrom] = useState(weakOnly ? 'weak' : 'mix'), [want, setWant] = useState('10'), [instant, setInstant] = useState(() => local.get('biology-instant', false))
  const [pool, setPoolOnly] = useState(() => chapter ? chapterPool(chapter, BANK) : readPool()), [open, setOpen] = useState(false), [ties] = useState(() => shuffle(chapters.map(c => c.id)))
  // A quiz opened for one chapter starts with only that chapter, which shouldn't replace the student's usual pool.
  const setPool = p => { setPoolOnly(p); if (!chapter) local.set('biology-pool', p) }
  const ids = weak.map(w => w.id), weakPool = useMemo(() => weakQuestions(ids, attempts), [weak, attempts]), isWeak = from === 'weak', asked = Math.max(1, Math.round(+want) || 1)
  const plan = planPool(asked, pool, BANK, ties), max = isWeak ? weakPool.length : plan.size, n = Math.min(max, asked), presets = [...new Set([5, 10, 20, 40, max])].filter(x => x <= max && x > 0)
  const same = p => KEYS.every(k => pool[k] === p[k]), usual = same(POOL)
  return <main className="w narrow"><h1>Set up a quiz</h1>
    {old && <p className="notice">You have an unfinished quiz. <button className="link" onClick={resume}>Continue it</button></p>}
    <fieldset><legend>Questions from</legend><div className="bins big"><button aria-pressed={!isWeak} className={isWeak ? '' : 'on'} onClick={() => setFrom('mix')}>A mix of chapters</button><button aria-pressed={isWeak} className={isWeak ? 'on' : ''} disabled={!weak.length} onClick={() => setFrom('weak')}>My weak spots ({weak.length})</button></div>
      {!weak.length && <p className="hint">Weak spots appear here after you miss a question.</p>}</fieldset>
    {isWeak && <ul className="plain">{weak.map(w => <li key={w.id}>{w.name}</li>)}</ul>}
    {!isWeak && <fieldset><legend>Question pool: {plan.size}</legend>
      <ul className="inside">{chapters.filter(c => pool[c.id]).map(c => <li key={c.id}>Chapter {c.id}: <b>{pool[c.id]}</b></li>)}{plan.words > 0 && <li>Vocab: <b>{plan.words}</b></li>}{!plan.size && <li>Empty. Every slider is at 0.</li>}</ul>
      <div className="btns"><button className="btn alt" aria-expanded={open} aria-controls="pool" onClick={() => setOpen(!open)}>{open ? 'Hide sliders' : 'Customize pool'}</button>{(open || !usual) && <button className="btn alt" disabled={usual} onClick={() => setPool(POOL)}>Reset to defaults</button>}{open && <button className="btn alt" disabled={same(LIMITS)} onClick={() => setPool(LIMITS)}>Add everything</button>}</div>
      {open && <div id="pool"><p className="hint">Each slider sets how many questions go into the pool. Moving one doesn't change the others. <span className="usual-mark" /> marks the default.</p>
        {chapters.map(c => <PoolSlider key={c.id} usual={POOL[c.id]} max={LIMITS[c.id]} name={`${c.id}. ${c.title}`} value={pool[c.id]} onChange={v => setPool({ ...pool, [c.id]: v })} />)}
        <PoolSlider usual={POOL.V} max={LIMITS.V} name="Vocab, where you type the word" value={pool.V} onChange={v => setPool({ ...pool, V: v })} />
        <p className="hint">Vocab words come from the chapters in your pool. If every chapter is at 0, they come from all of them.</p></div>}
      {plan.words < pool.V && <p className="hint" role="status">The chapters in your pool have {some(plan.words, 'vocab word')}, so that's how many go in.</p>}</fieldset>}
    {max > 0 && <fieldset><legend>How many questions?</legend><div className="bins big">{presets.map(p => <button key={p} aria-pressed={n === p} className={n === p ? 'on' : ''} onClick={() => setWant(String(p))}>{p === max ? `All ${p}` : p}</button>)}
      <label className="num">or type a number<input type="number" inputMode="numeric" min="1" max={max} value={want} onChange={e => setWant(e.target.value)} onBlur={() => setWant(String(n))} /></label></div>
      {!isWeak && <p className="hint">Your quiz pulls these from the pool at random, and each part keeps its share.</p>}</fieldset>}
    <label className="ck"><input type="checkbox" checked={instant} onChange={e => { setInstant(e.target.checked); local.set('biology-instant', e.target.checked) }} /><span>Show the answer and explanations after each question</span></label>
    <button className="btn go" disabled={!n} onClick={() => start(seen => isWeak ? pickQuiz(weakPool, n, seen) : pickFromPool(plan, BANK, seen), instant)}>{n ? `Start ${some(n, 'question')}` : 'Add something to the pool'}</button></main>
}

function Run({ run, setRun, finish, quit }) {
  const { items, at, instant, checked } = run, item = items[at], q = question[item.id], isChecked = checked.includes(at), last = at === items.length - 1
  const [ask, setAsk] = useState(''), top = useRef(), first = useRef(true)
  useEffect(() => { if (first.current) { first.current = false; return } top.current?.focus({ preventScroll: true }); scrollTo(0, 0) }, [at])
  const set = (a, part) => { setAsk(''); setRun({ ...run, items: items.map((x, i) => i === at ? { ...x, a, part } : x) }) }
  const go = i => { setAsk(''); setRun({ ...run, at: i }) }
  const blank = items.filter(i => i.a === null).length, skipped = items.slice(0, at).filter(i => i.a === null).length
  const end = () => blank && ask !== 'end' ? setAsk('end') : finish(items)
  // Remember when it was checked, because practice on a similar question can come before the quiz is finished.
  const check = () => setRun({ ...run, checked: [...checked, at], items: items.map((x, i) => i === at ? { ...x, when: Date.now() } : x) })
  const ok = isChecked && grade(q, item.a, terms).ok
  return <main className="w narrow"><div className="bar" ref={top} tabIndex="-1"><span>Question {at + 1} of {items.length}{' '}<small className="count">{items.length - blank} answered</small></span><button className="link" onClick={() => setAsk(ask === 'quit' ? '' : 'quit')}>Quit</button></div>
    <div className="track" aria-hidden="true"><i style={{ width: `${100 * (items.length - blank) / items.length}%` }} /></div>
    {skipped > 0 && <p className="skipped">You skipped {skipped} question{skipped === 1 ? '' : 's'}. <button className="link" onClick={() => go(items.findIndex(i => i.a === null))}>Go back to {skipped === 1 ? 'it' : 'the first one'}</button></p>}
    {ask === 'quit' && <div className="notice"><p>Quit this quiz? These answers won't be saved.</p><div className="btns"><button className="btn" onClick={() => setAsk('')}>Keep going</button><button className="btn alt" onClick={quit}>Quit</button></div></div>}
    <p className="meta">Chapter {q.ch}: {skill[q.skill].name}</p>
    {isChecked ? <><p className={'verdict ' + (ok ? 'good' : 'bad')} role="status">{ok ? 'Correct' : 'Not quite'}</p><Explained item={item} ok={ok} />{!ok && <Similar key={item.id} q={q} used={items.map(i => i.id)} unsaved={items.filter((_, i) => checked.includes(i)).map(i => ({ id: i.id, ok: grade(question[i.id], i.a, terms).ok, when: i.when }))} link />}</> : <Ask item={item} onChange={set} onEnter={instant ? check : last ? end : () => go(at + 1)} />}
    {ask === 'end' && <div className="notice" role="alert"><p>{blank} question{blank === 1 ? ' has' : 's have'} no answer. {blank === 1 ? 'It counts' : 'They count'} as wrong in your score.</p><div className="btns"><button className="btn" onClick={() => go(items.findIndex(i => i.a === null))}>Go to the first one</button><button className="btn alt" onClick={() => finish(items)}>Finish anyway</button></div></div>}
    <div className="btns foot">{at > 0 && <button className="btn alt" onClick={() => go(at - 1)}>Previous</button>}
      {instant && !isChecked && item.a !== null ? <button className="btn" onClick={check}>Check answer</button> : last ? <button className="btn" onClick={end}>Finish quiz</button> : <button className={'btn' + (item.a === null ? ' alt' : '')} onClick={() => go(at + 1)}>{item.a === null ? 'Skip' : 'Next'}</button>}
      <span className="helpers">{usesTable(item.id) && <TableButton key={item.id} about={q.q} />}{usesBiomes(item.id) && <BiomeButton key={item.id} about={<>{q.q}{q.table && ' ' + q.table.slice(1).map(r => r.join(': ')).join('. ') + '.'}</>} />}<CalculatorButton /></span></div></main>
}

export function Ring({ pct }) {
  const r = 70, c = 2 * Math.PI * r, [p, set] = useState(0)
  useEffect(() => { const f = requestAnimationFrame(() => requestAnimationFrame(() => set(pct))); return () => cancelAnimationFrame(f) }, [pct])
  return <svg className="ring" viewBox="0 0 170 170" role="img" aria-label={`${pct}%`}><circle cx="85" cy="85" r={r} fill="none" stroke="var(--tint)" strokeWidth="16" /><circle cx="85" cy="85" r={r} fill="none" stroke="var(--act)" strokeWidth="16" strokeLinecap={pct ? 'round' : 'butt'} strokeDasharray={c} strokeDashoffset={c * (1 - p / 100)} transform="rotate(-90 85 85)" className="sweep" /><text x="85" y="98" textAnchor="middle" fontSize="38" fontWeight="800" fill="var(--ink)">{pct}%</text></svg>
}

const STATES = { right: ['good', 'Correct'], fixed: ['good', 'Fixed'], missed: ['bad', 'Missed'], still: ['bad', 'Still missed'], skipped: ['unanswered', 'Skipped'] }
const ICONS = { good: 'M4 12.5l5.5 5.5L20 7', bad: 'M6 6l12 12M18 6L6 18', unanswered: 'M5 12h14' }

/** What a student answered, in a few words. */
const said = i => { const q = question[i.id]; return i.a === null ? 'skipped' : q.type === 'order' ? 'a different order' : q.type === 'match' ? 'different matches' : typeof i.a === 'number' ? q.options[i.a].text : i.a }

/** One question in the review. It opens to show the answers and explanations. */
function Row({ row: { item, first, state }, n, used, open, toggle }) {
  const q = question[item.id], [tone, label] = STATES[state]
  // The row above gets shorter, so bring its heading back into view.
  const close = e => {
    const head = e.currentTarget.closest('details').firstElementChild
    toggle(item.id, false)
    requestAnimationFrame(() => { head.focus({ preventScroll: true }); head.scrollIntoView({ block: 'nearest' }) })
  }
  return <details className={'row-q tone-' + tone} open={open} onToggle={e => e.currentTarget.open !== open && toggle(item.id, e.currentTarget.open)}>
    <summary><span className="n">{n}<span className="sr">. </span></span><span className="ask">{q.q}</span><span className="status"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[tone]} /></svg>{label}</span></summary>
    <div className="inner"><p className="meta">{skill[q.skill].name}</p>{first && <p>First try: {said(first)}</p>}
      <Explained item={item} ok={item.ok} as={null} /><div className="btns"><Similar q={q} used={used} link={item.ok} />{!item.ok && <a className="btn alt" href={'#' + lessonHash(skill[q.skill].lesson)}>Read this in the study guide</a>}<button className="btn alt" onClick={close}>Close question</button></div></div></details>
}

export function Review({ t }) {
  const { state } = useStore(), all = withRedos(state.quizzes), quiz = all.find(z => String(z.t) === t || z.redos.some(r => String(r.t) === t))
  const { rows, before, now, fixed, tried } = standing({ items: quiz?.items.filter(i => question[i.id]) || [], redos: quiz?.redos }), redone = tried > 0
  const [show, setShow] = useState(redone ? 'redone' : 'all'), [open, setOpen] = useState([])
  // Printing includes every answer, then puts the rows back.
  useEffect(() => {
    let was = null
    const before = () => { was = [...document.querySelectorAll('.row-q:not([open])')]; for (const d of was) d.open = true }, after = () => { for (const d of was || []) d.open = false }
    addEventListener('beforeprint', before); addEventListener('afterprint', after)
    return () => { removeEventListener('beforeprint', before); removeEventListener('afterprint', after) }
  }, [])
  if (!rows.length) return <main className="w narrow"><h1>That quiz isn't here</h1><p>It may be on another account or older than your last 60 quizzes.</p><a className="btn" href="#quiz">Start a new quiz</a></main>
  const total = rows.length, pct = Math.round(100 * now / total), missed = rows.filter(r => !r.item.ok), used = rows.map(r => r.item.id)
  const byCh = chapters.map(c => { const x = rows.filter(r => String(question[r.item.id].ch) === c.id); return { c, n: x.length, k: x.filter(r => r.item.ok).length } }).filter(x => x.n)
  const retry = () => { local.set(DRAFT, { who: state.user?.uid || '', of: quiz.t, items: missed.map(r => retryItem(question[r.item.id], r.item)), at: 0, instant: local.get('biology-instant', false), checked: [] }); location.hash = 'quiz' }
  const tabs = [...(redone ? [['redone', 'Redone', r => r.first]] : []), ['all', 'All', () => true], ['missed', redone ? 'Still missed' : 'Missed', r => !r.item.ok]], shown = rows.filter(tabs.find(x => x[0] === show)[2]), ids = shown.map(r => r.item.id)
  const redo = redone ? `Retry the ${missed.length} still missed` : 'Retry missed questions'
  const toggle = (id, on) => setOpen(o => on ? [...new Set([...o, id])] : o.filter(x => x !== id))
  return <main className="w narrow"><section className="score"><Ring pct={pct} /><div><h1>{redone ? `You fixed ${fixed} of ${tried}` : message(now === total ? 100 : Math.min(pct, 99))}</h1><p className="lead">{redone ? `First try: ${before} of ${total}. Now: ${now} of ${total}.` : `${now} of ${total} correct`}</p><div className="btns">{missed.length > 0 && <button className="btn" onClick={retry}>{redo}</button>}<a className="btn alt" href="#quiz-new">New quiz</a></div></div></section>
    {byCh.length > 1 && <section className="bars" aria-label="Score by chapter">{byCh.map(({ c, n, k }) => <div key={c.id}><span>{c.id}. {c.title}</span><div className="track"><i style={{ width: `${100 * k / n}%` }} /></div><b>{k}/{n}</b></div>)}</section>}
    <div className="bar"><h2>Review</h2><div className="bins">{tabs.map(([k, name, has]) => { const n = rows.filter(has).length; return <button key={k} className={show === k ? 'on' : ''} aria-pressed={show === k} disabled={!n} onClick={() => setShow(k)}>{name} ({n})</button> })}</div></div>
    <p className="hint">Choose a question to see your answer and why it's right or wrong.</p>
    <div className="btns tools-row"><button className="btn alt" disabled={ids.every(id => open.includes(id))} onClick={() => setOpen([...new Set([...open, ...ids])])}>Open all</button><button className="btn alt" disabled={!ids.some(id => open.includes(id))} onClick={() => setOpen(open.filter(id => !ids.includes(id)))}>Close all</button>
      <span className="helpers">{rows.some(r => usesTable(r.item.id)) && <TableButton />}{rows.some(r => usesBiomes(r.item.id)) && <BiomeButton />}<CalculatorButton /></span></div>
    <div className="rows-q">{rows.map((r, i) => shown.includes(r) && <Row key={r.item.id} row={r} n={i + 1} used={used} open={open.includes(r.item.id)} toggle={toggle} />)}</div>
    <div className="btns end">{missed.length > 0 && <button className="btn" onClick={retry}>{redo}</button>}<a className="btn alt" href="#quiz-new">New quiz</a><a className="btn alt" href="#home">Go home</a></div>
  </main>
}
