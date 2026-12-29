import { useRef, useState } from 'react'
import { SIGN_IN, activities, chapters, guides, mainWords, vocabKey } from '../data.js'
import { standing, withRedos } from '../../shared/quiz.js'
import { hasWork, useStore } from '../store.jsx'
import { LIST } from './Games.jsx'
import { SIMS } from './Sims.jsx'
import { useWeak } from './Quiz.jsx'
import Cells from '../parts/Cells.jsx'
import { useJustCleared } from '../parts/Cleared.jsx'
import Tour from '../parts/Tour.jsx'

const Meter = ({ k, n, label }) => <span className="meter"><span className="track"><i style={{ width: `${100 * k / n}%` }} /></span>{label}</span>
const count = (state, id) => { const a = activities[id], w = mainWords(id); return { done: a.filter(x => state.guide[x.ref]?.d).length, all: a.length, known: w.filter(v => state.vocab[vocabKey(v)] === 1).length, words: w.length } }

/** Asks students to pass the site on and says where to report bugs. */
function Share() {
  const [said, setSaid] = useState(''), link = location.origin + location.pathname
  const copy = async () => { try { await navigator.clipboard.writeText(link); setSaid('Link copied') } catch { setSaid(link) } }
  return <section className="share" aria-label="Share this site"><p><b>Share this with your friends!</b> Found a bug or a mistake? Post it in the Canvas discussion.</p><div><button className="btn alt" onClick={copy}>Copy link</button><span role="status">{said}</span></div></section>
}

export default function Home() {
  const { state } = useStore(), weak = useWeak().filter(s => s.weak), [tour, setTour] = useState(false), opener = useRef(), just = useJustCleared(weak)
  return <main><section className="hero"><Cells /><div className="w"><h1>Study and practice for BLMS biology finals</h1><p>Quizzes that explain every answer, plus vocab practice, crosswords, study guides, simulators and games for Chapters 1 to 7.</p><div className="btns"><a className="btn pink" href="#quiz">Start a quiz</a><a className="btn ghost" href="#vocab-quiz">Vocab quiz</a><a className="btn ghost" href="#crosswords">Crosswords</a><a className="btn ghost" href="#guides">Open the study guides</a></div><button ref={opener} className="tour-open" aria-expanded={tour} onClick={() => setTour(!tour)}>New here? Take a quick tour</button></div></section>
    <div className="w">{tour && <Tour close={() => { setTour(false); opener.current.focus() }} />}{(weak.length > 0 || just.any) && <section className="weak"><div><h2>Your weak spots</h2><p>Get two in a row right to clear one.</p></div><ul className="plain">{just.rows}{weak.slice(0, 4).map(s => <li key={s.id}>{s.name}</li>)}{weak.length > 4 && <li>and {weak.length - 4} more</li>}</ul>{weak.length > 0 && <a className="btn" href="#quiz-weak">Practice these</a>}</section>}
      <Share />
      <ChapterList state={state} title="Chapters" note="The study guides are interactive versions of the ones on Canvas, except for Chapters 1 and 2." />
      <section><h2 className="band">Games</h2><div className="rows games">{LIST.map(([h, t, d]) => <a key={h} href={'#' + h}><h3>{t}</h3><p>{d}</p></a>)}</div></section>
      <section><h2 className="band">Simulators</h2><div className="rows">{SIMS.map(([h, t, d]) => <a key={h} href={'#' + h}><h3>{t}</h3><p>{d}</p></a>)}</div></section></div></main>
}

function ChapterList({ state, title, note }) {
  return <section>{title && <h2 className="band">{title}</h2>}{note && <p className="lead">{note}</p>}<div className="chapters">{guides.map(g => { const c = count(state, g.id), M = g.id === 'M', h = M ? 'microscope' : 'chapter-' + g.id
    return <article key={g.id}><span className="chno" aria-hidden="true">{M ? <svg viewBox="0 0 32 40"><path d="M12 4l9 15M8 27h15M4 37h24M23 13c8 6 8 18-2 24" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" /></svg> : g.id}</span><div><h3><a href={'#' + h}>{g.title}</a></h3><p>{g.lessons.map(l => l.title).join(' · ')}</p><div className="meters"><Meter k={c.done} n={c.all} label={`${c.done} of ${c.all} activities`} /><Meter k={c.known} n={c.words} label={`${c.known} of ${c.words} words`} /></div></div>
      <div className="links"><a href={'#' + h}>Study guide</a><a href={`#${h}-words`}>Vocab</a>{M ? <a href="#sim-microscope">Simulator</a> : <a href={`#quiz-${g.id}`}>Quiz</a>}</div></article> })}</div></section>
}

export function Guides() {
  const { state } = useStore()
  return <main className="w"><h1>Study guides and vocab</h1><p className="lead">Each guide has a vocab list, flashcards and a matching game.</p><ChapterList state={state} /></main>
}

const when = t => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

export function Skills({ stats, none, who = 'you' }) {
  return <><h2 className="band">Topics</h2>{stats.some(x => x.tries) && <p className="key">2/3 means {who} got 2 right out of 3 questions answered on that topic. {who === 'you' ? 'Clearing weak spots doesn\'t change these numbers.' : ''}</p>}{stats.some(x => x.tries) ? chapters.map(c => { const s = stats.filter(x => String(x.ch) === c.id && x.tries); return s.length > 0 && <section key={c.id}><h3 className="sub">Chapter {c.id}: {c.title}</h3><div className="bars">{s.map(x => <div key={x.id}><span>{x.name}{x.weak && <em>Weak spot</em>}</span><div className="track"><i style={{ width: `${100 * x.right / x.tries}%` }} /></div><b>{x.right}/{x.tries}</b></div>)}</div></section> }) : <p>{none}</p>}</>
}

export function Past({ quizzes, link = true, remove, none }) {
  const [sure, setSure] = useState(null), [error, setError] = useState('')
  const go = async t => { setError(''); try { await remove(t); setSure(null) } catch (e) { setError(e.message) } }
  return <><h2 className="band">Past quizzes</h2>{quizzes.length ? <ul className="past">{withRedos(quizzes).map(z => { const { before, now: k } = standing(z), n = z.items.length, redone = z.redos.length > 0, row = <><b>{Math.round(100 * k / n)}%</b><span>{redone ? `First try: ${before} of ${n}. Now: ${k} of ${n}.` : `${k} of ${n} correct`}</span><span>{when(z.t)}</span></>
    return <li key={z.t}>{link ? <a href={'#review-' + z.t}>{row}</a> : <div>{row}</div>}{remove && sure !== z.t && <button className="btn alt" aria-label={`Delete quiz from ${when(z.t)}, ${k} of ${z.items.length} correct`} onClick={() => { setError(''); setSure(z.t) }}>Delete</button>}
      {sure === z.t && <section role="group" aria-label="Delete this quiz"><p>Delete this quiz{redone && ' and its redos'}? Its answers will no longer count in your topics.</p><span className="btns"><button autoFocus className="btn danger" onClick={() => go(z.t)}>Delete quiz</button><button className="btn alt" onClick={() => setSure(null)}>Keep it</button></span>{error && <p className="error" role="alert">{error}</p>}</section>}</li> })}</ul> : <p>{none}</p>}</>
}

function Clear() {
  const { clearProgress } = useStore(), [sure, setSure] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('')
  const go = async () => { setBusy(true); setError(''); try { await clearProgress(); window.scrollTo(0, 0) } catch (e) { setError(e.message); setBusy(false) } }
  return <section className="les"><h2>Clear all progress</h2>{sure ? <><p>This permanently deletes your quiz results, topic scores, study guide answers, vocab progress and crosswords.</p><div className="btns"><button autoFocus className="btn danger" disabled={busy} onClick={go}>Clear everything</button><button className="btn alt" onClick={() => setSure(false)}>Keep it</button></div></> : <><p>Start over with nothing saved.</p><button className="btn alt" onClick={() => setSure(true)}>Clear all progress</button></>}{error && <p className="error" role="alert">{error}</p>}</section>
}

function WeakSpots({ weak }) {
  const { clearWeak } = useStore(), [sure, setSure] = useState(false), one = weak.length === 1
  return <section className="notice spots" aria-label="Weak spots">{sure ? <><p>Clear {one ? 'your weak spot' : `all ${weak.length} weak spots`}? Your quizzes and scores stay. A topic becomes a weak spot again if you miss a new question on it.</p><div className="btns"><button autoFocus className="btn danger" onClick={clearWeak}>Clear {one ? 'it' : 'them'}</button><button className="btn alt" onClick={() => setSure(false)}>Keep {one ? 'it' : 'them'}</button></div></>
    : <><p>You have <b>{weak.length} weak spot{one ? '' : 's'}</b>. Get two in a row right to clear one.</p><div className="btns"><a className="btn" href="#quiz-weak">Practice {one ? 'it' : 'them'}</a><button className="btn alt" onClick={() => setSure(true)}>Clear all weak spots</button></div></>}</section>
}

export function Progress() {
  const { state, removeQuiz } = useStore(), stats = useWeak(), weak = stats.filter(x => x.weak), just = useJustCleared(weak)
  return <main className="w"><h1>Your progress</h1>{!state.user && <p className="notice">This is saved only in this browser. {SIGN_IN && <><a href="#account">Sign in</a> to use it on any device.</>}</p>}
    {just.any && <ul className="plain just-list">{just.rows}</ul>}
    {weak.length > 0 && <WeakSpots weak={weak} />}
    <Skills stats={stats} none={<>Take a quiz to see how you're doing on each topic. <a href="#quiz">Start one</a></>} /><Past quizzes={state.quizzes} remove={removeQuiz} none="Your last 60 quizzes will be listed here." />{hasWork(state) && <Clear />}</main>
}
