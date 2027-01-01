import { useEffect, useRef, useState } from 'react'
import { gradeTyped, normalize } from '../../shared/grade.js'
import { message, standing } from '../../shared/quiz.js'
import { differ, meant } from '../../shared/mixups.js'
import { alsoRight, both, gradeVocab, keyOf, noTwins, pickVocab, plain } from '../../shared/vocab.js'
import { chapters, guideHash, lessonName, pickWords, word, wordTerms, words } from '../data.js'
import { local, useStore } from '../store.jsx'
import { ExtraToggle, useExtra } from '../parts/Extra.jsx'
import { Slash } from '../parts/Text.jsx'
import { Ring } from './Quiz.jsx'

const SAVED = 'biology-vocab-quiz'
const valid = r => Array.isArray(r.items) && r.items.length > 0 && r.items.every(i => word[i.k] && (!i.options || i.options.every(k => word[k]))) && (!r.from || valid(r.from))
const read = who => { const r = local.get(SAVED, null); return r && r.who === who && valid(r) ? r : null }
const CHOICES = chapters.map(c => [c.id, `${c.id}. ${c.title}`])

export default function VocabQuiz() {
  const { state, setVocab } = useStore(), who = state.user?.uid || '', [run, setRun] = useState(() => read(who))
  useEffect(() => { local.set(SAVED, run && { ...run, who }) }, [run, who])
  // A redo of missed words keeps the results it came from, so the score is still for the whole quiz.
  const start = (pool, n, from) => { setRun({ items: pickVocab(pool, n, state.vocab, words), at: 0, shown: false, done: false, from }); scrollTo(0, 0) }
  // Missed words go on the review list. Only typing a word from memory marks it as known.
  const finish = items => {
    for (const i of items) { const { ok } = gradeVocab(i, word[i.k], wordTerms); if (!ok) setVocab(i.k, 0); else if (!i.options) setVocab(i.k, 1) }
    setRun({ ...run, items, done: true }); scrollTo(0, 0)
  }
  if (!run) return <Setup start={start} known={state.vocab} />
  if (run.done) return <Results run={run} again={(pool, from) => start(pool, pool.length, from)} fresh={() => { setRun(null); scrollTo(0, 0) }} />
  return <Run run={run} setRun={setRun} finish={finish} quit={() => setRun(run.from ? { ...run.from, done: true } : null)} />
}

function Setup({ start, known }) {
  const missed = words.filter(w => known[keyOf(w)] === 0)
  const [from, setFrom] = useState('class'), [chs, setChs] = useState(CHOICES.map(c => c[0])), [want, setWant] = useState('20'), [extra, setExtra] = useExtra(), inChs = words.filter(w => chs.includes(w.ch))
  const pool = from === 'missed' ? missed : pickWords(from === 'class' ? words : inChs, extra), max = noTwins(pool).length
  const n = Math.min(max, Math.max(1, Math.round(+want) || 1)), presets = [...new Set([10, 20, 40, max])].filter(x => x <= max && x > 0)
  const by = missed.reduce((a, w) => ({ ...a, [w.lesson]: [...(a[w.lesson] || []), w] }), {})
  return <main className="w narrow"><h1>Vocab quiz</h1><p className="lead">Type the word for most meanings, and choose the meaning for the rest.</p>
    <fieldset><legend>Words from</legend><div className="bins big">{[['class', 'Class list'], ['chapters', 'Chapters I choose'], ['missed', `Words to review (${missed.length})`]].map(([k, t]) => <button key={k} aria-pressed={from === k} className={from === k ? 'on' : ''} disabled={k === 'missed' && !missed.length} onClick={() => setFrom(k)}>{t}</button>)}</div>
      {from === 'class' && <><p className="hint">The class list covers Chapters 1 to 5. Every word from Chapters 6 and 7 is included too.</p><ExtraToggle words={words} on={extra} onChange={setExtra} /></>}</fieldset>
    {from === 'chapters' && <fieldset><legend>Chapters</legend>{CHOICES.map(([id, t]) => <label className="ck" key={id}><input type="checkbox" checked={chs.includes(id)} onChange={e => setChs(e.target.checked ? [...chs, id] : chs.filter(x => x !== id))} /><span>{t}</span></label>)}
      <button className="link" onClick={() => setChs(chs.length === CHOICES.length ? [] : CHOICES.map(c => c[0]))}>{chs.length === CHOICES.length ? 'Clear all' : 'Choose all'}</button><ExtraToggle words={inChs} on={extra} onChange={setExtra} /></fieldset>}
    {from === 'missed' && <ul className="plain">{Object.entries(by).map(([l, ws]) => <li key={l}><b>{lessonName[l]}:</b> {ws.map(plain).join(', ')}</li>)}</ul>}
    <fieldset><legend>How many words?</legend><div className="bins big">{presets.map(p => <button key={p} aria-pressed={n === p} className={n === p ? 'on' : ''} onClick={() => setWant(String(p))}>{p === max ? `All ${p}` : p}</button>)}
      <label className="num">or type a number<input type="number" inputMode="numeric" min="1" max={max || 1} value={want} onChange={e => setWant(e.target.value)} onBlur={() => setWant(String(n))} /></label></div></fieldset>
    <button className="btn go" disabled={!pool.length} onClick={() => start(pool, n)}>{pool.length ? `Start ${n} word${n === 1 ? '' : 's'}` : 'Choose at least one chapter'}</button></main>
}

function Run({ run, setRun, finish, quit }) {
  const { items, at, shown } = run, item = items[at], w = word[item.k], last = at === items.length - 1, [ask, setAsk] = useState(false), field = useRef(), next = useRef()
  useEffect(() => { (shown ? next : field).current?.focus({ preventScroll: true }) }, [at, shown])
  const set = a => setRun({ ...run, items: items.map((x, i) => i === at ? { ...x, a } : x) })
  const reveal = (a = item.a) => setRun({ ...run, shown: true, items: items.map((x, i) => i === at ? { ...x, a } : x) })
  const go = () => { setAsk(false); if (last) finish(items); else { setRun({ ...run, at: at + 1, shown: false }); scrollTo(0, 0) } }
  const answered = items.slice(0, shown ? at + 1 : at), count = plain(w).split(/[ -]/).length
  return <main className="w narrow"><div className="bar"><span>Word {at + 1} of {items.length}{' '}<small className="count">{answered.length} done</small></span><button className="link" onClick={() => setAsk(!ask)}>Stop here</button></div>
    <div className="track" aria-hidden="true"><i style={{ width: `${100 * answered.length / items.length}%` }} /></div>
    {ask && <div className="notice"><p>{answered.length ? `See your results for the ${answered.length} word${answered.length === 1 ? '' : 's'} you've done?` : 'Quit this quiz?'}</p><div className="btns"><button className="btn" onClick={() => setAsk(false)}>Keep going</button>{answered.length ? <button className="btn alt" onClick={() => finish(answered)}>See results</button> : <button className="btn alt" onClick={quit}>Quit</button>}</div></div>}
    {item.options ? <><p className="meta">Choose the meaning</p><h1 className="ask"><Slash>{both(w)}</Slash></h1>
      <div role="radiogroup" aria-label="Meanings">{item.options.map((k, n) => <button key={k} role="radio" aria-checked={item.a === k} disabled={shown} className={'opt' + (shown ? k === item.k ? ' ok' : k === item.a ? ' no' : '' : k === item.a ? ' on' : '')} onClick={() => set(k)}><b>{'ABCD'[n]}</b>{word[k].def}</button>)}</div></>
      : <><p className="meta">Type the word{count > 1 && ` (${count} words)`}</p><h1 className="ask">{w.def}</h1>
        {!shown && <label className="typed">Your answer<input ref={field} value={item.a ?? ''} maxLength="60" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck="false" onChange={e => set(e.target.value.trim() ? e.target.value : null)} onKeyDown={e => { if (e.key !== 'Enter') return; e.preventDefault(); if (item.a?.trim() && !e.repeat) reveal() }} /><small>Small typos are okay here, but a crossword needs exact spelling.</small></label>}</>}
    {shown && <Verdict item={item} w={w} />}
    <div className="btns foot">{shown ? <button ref={next} className="btn" onKeyDown={e => e.repeat && e.preventDefault()} onClick={go}>{last ? 'See results' : 'Next word'}</button> : <><button className="btn" disabled={!item.a?.trim()} onClick={() => reveal()}>Check</button><button className="btn alt" onClick={() => reveal(null)}>I don't know</button></>}</div></main>
}

function Verdict({ item, w }) {
  const { ok } = gradeVocab(item, w, wordTerms), said = !item.options && item.a ? normalize(item.a) : ''
  const other = !ok && (item.options ? word[item.a] : meant(item.a, words)), how = other && differ(other, w)
  const same = ok && !item.options && alsoRight(w).some(t => [normalize(t), normalize(t) + 's'].includes(said)), typo = ok && !item.options && gradeTyped({ answers: [plain(w), ...alsoRight(w)], confused: [] }, item.a, wordTerms).typo
  return <div role="status"><p className={'verdict ' + (ok ? 'good' : 'bad')}>{ok ? 'Correct' : 'Not quite'}</p>
    {!item.options && (!ok || same || typo) && <p>{ok ? same ? 'That works too. The word on the list is ' : 'Check the spelling: ' : 'The word is '}<b>{both(w)}</b>.</p>}
    {other && other !== w && <p>{item.options ? 'The meaning you chose is for ' : 'You typed '}<b>{item.options ? both(other) : plain(other)}</b>{item.options || how ? '.' : `, which means: ${other.def}`}{how && <> <b>How they differ:</b> {how}</>}</p>}</div>
}

const marks = items => items.map(i => ({ id: i.k, a: i.a, ok: gradeVocab(i, word[i.k], wordTerms).ok }))
/** The first quiz's items, followed by each redo's. */
const tries = run => run.from ? [...tries(run.from), run.items] : [run.items]

function Results({ run, again, fresh }) {
  const [first, ...redos] = tries(run).map(marks), items = first, stand = standing({ items: first, redos: redos.map(items => ({ items })) }), redone = redos.length > 0
  const marked = stand.rows.map(r => ({ w: word[r.item.id], ok: r.item.ok })), right = marked.filter(m => m.ok).length, missed = marked.filter(m => !m.ok).map(m => m.w), pct = Math.round(100 * right / items.length)
  const lessons = [...new Set(marked.map(m => m.w.lesson))].sort().map(l => { const all = marked.filter(m => m.w.lesson === l); return { l, n: all.length, k: all.filter(m => m.ok).length, bad: all.filter(m => !m.ok).map(m => m.w) } })
  const work = lessons.filter(x => x.bad.length).sort((a, b) => b.bad.length - a.bad.length || a.k / a.n - b.k / b.n), good = lessons.filter(x => !x.bad.length)
  return <main className="w narrow"><section className="score"><Ring pct={pct} /><div><h1>{redone ? `You fixed ${stand.fixed} of ${stand.tried}` : message(missed.length ? Math.min(pct, 99) : 100)}</h1><p className="lead">{redone ? `First try: ${stand.before} of ${items.length} words. Now: ${right} of ${items.length}.` : `${right} of ${items.length} words correct`}</p><div className="btns">{missed.length > 0 && <button className="btn" onClick={() => again(missed, run)}>{redone ? `Practice the ${missed.length} still missed` : 'Practice the ones I missed'}</button>}<button className={missed.length ? 'btn alt' : 'btn'} onClick={fresh}>New vocab quiz</button><a className="btn alt" href="#crosswords">Crosswords</a></div></div></section>
    {work.length > 0 && <><h2>Lessons to work on</h2>{work.map(({ l, n, k, bad }) => <section className="q" key={l}><div className="bar"><h3>{lessonName[l]}</h3><span>{k} of {n} correct</span></div><dl className="missed">{bad.map(w => <div key={keyOf(w)}><dt>{plain(w)}</dt><dd>{w.def}</dd></div>)}</dl><a href={`#${guideHash(bad[0].ch)}-words`}>Review the Chapter {bad[0].ch} words</a></section>)}</>}
    {good.length > 0 && <><h2 style={{ marginTop: 32 }}>No misses</h2><ul className="plain">{good.map(({ l, n }) => <li key={l}>{lessonName[l]} ({n} of {n})</li>)}</ul></>}
    <div className="btns end"><button className="btn alt" onClick={fresh}>New vocab quiz</button><a className="btn alt" href="#home">Go home</a></div></main>
}
