import '@fontsource-variable/figtree'
import './site.css'
import { Component, StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { countPage } from './analytics.js'
import { SIGN_IN } from './data.js'
import { StoreProvider, useStore } from './store.jsx'
import Account from './pages/Account.jsx'
import Guide from './pages/Guide.jsx'
import Home, { Guides, Progress } from './pages/Home.jsx'
import Quiz, { Review } from './pages/Quiz.jsx'
import Students, { Student } from './pages/Students.jsx'
import Crosswords, { Crossword } from './pages/Crosswords.jsx'
import VocabQuiz from './pages/VocabQuiz.jsx'
import { CalculatorProvider } from './parts/Calculator.jsx'
import Theme from './parts/Theme.jsx'
import { ClearedNote } from './parts/Cleared.jsx'
import { Climb, Games, Match, Plant, Speed } from './pages/Games.jsx'
import Microscope from './pages/Microscope.jsx'
import Species from './pages/Species.jsx'
import Sims, { Macromolecules, PeriodicTable, Population, Pyramid } from './pages/Sims.jsx'

const PARTS = ['words', 'cards', 'match']

// Pages that can have math on them. The calculator closes on any other page.
const MATH = /^(quiz|game-climb|review-|sim-pyramid|sim-population|sim-species|(chapter-\d|microscope|lab)(?!.*-(words|cards|match)$))/

/** Turns the part of the address after # into [page, title, menu item]. */
function route(h) {
  let m
  if ((m = /^(?:chapter-([1-7])|(microscope|lab))(?:-([a-z\d-]+))?$/.exec(h))) {
    const id = m[1] || (m[2] === 'lab' ? 'L' : 'M'), part = PARTS.includes(m[3]) ? m[3] : '', lesson = m[3] && !part ? (m[1] ? `${id}-${m[3]}` : m[3]) : ''
    return [<Guide key={id} id={id} part={part} lesson={lesson} />, m[1] ? 'Chapter ' + id : id === 'L' ? 'Lab equipment and safety' : 'Microscope', 'guides']
  }
  if ((m = /^quiz(?:-([1-7]|weak|new))?$/.exec(h))) return [<Quiz key={h} chapter={/\d/.test(m[1]) ? m[1] : ''} weakOnly={m[1] === 'weak'} fresh={m[1] === 'new'} />, 'Quiz', 'quiz']
  if ((m = /^review-(\d+)$/.exec(h))) return [<Review key={h} t={m[1]} />, 'Quiz review', 'quiz']
  if ((m = /^student-(\w+)$/.exec(h))) return [<Student key={h} uid={m[1]} />, 'Student', 'students']
  if ((m = /^crossword-([\w-]+)$/.exec(h))) return [<Crossword key={h} id={m[1]} />, 'Crossword', 'quiz']
  switch (h) {
    case 'vocab-quiz': return [<VocabQuiz />, 'Vocab quiz', 'quiz']
    case 'crosswords': return [<Crosswords />, 'Crosswords', 'quiz']
    case 'students': return [<Students />, 'Students', 'students']
    case 'guides': return [<Guides />, 'Study guides', 'guides']
    case 'games': return [<Games />, 'Games', 'games']
    case 'game-speed': return [<Speed />, 'Speed round', 'games']
    case 'game-climb': return [<Climb />, 'Food chain climb', 'games']
    case 'game-plant': return [<Plant />, 'Save the plant', 'games']
    case 'game-match': return [<Match />, 'Matching', 'games']
    case 'sims': return [<Sims />, 'Simulators', 'sims']
    case 'sim-population': return [<Population />, 'Population growth', 'sims']
    case 'sim-species': return [<Species />, 'Species interactions', 'sims']
    case 'sim-pyramid': return [<Pyramid />, 'Energy pyramid', 'sims']
    case 'sim-microscope': // The old address, kept so saved links still work.
    case 'scope-practice': return [<Microscope />, 'Microscope practice', 'quiz']
    case 'sim-macromolecules': return [<Macromolecules />, 'Macromolecules', 'sims']
    case 'sim-elements': return [<PeriodicTable />, 'Periodic table', 'sims']
    case 'progress': return [<Progress />, 'Progress', 'progress']
    case 'account': return [<Account />, 'Account', 'account']
    default: return [<Home />, 'Home', 'home']
  }
}

// Number each page visited in this tab, so Back stays on the site. With nothing to go back to, it goes home.
let step = history.state?.step ?? 0, returning = false
const visit = () => { returning = history.state?.step !== undefined; step = history.state?.step ?? step + 1; history.replaceState({ step }, '') }
history.replaceState({ step }, '')
// Remember how far down each page was, so Back and a refresh return to the same place.
const PLACES = 'biology-places', places = (() => { try { return JSON.parse(sessionStorage.getItem(PLACES)) || {} } catch { return {} } })()
history.scrollRestoration = 'manual'
addEventListener('scroll', () => { places[step] = Math.round(scrollY) }, { passive: true })
addEventListener('pagehide', () => { try { sessionStorage.setItem(PLACES, JSON.stringify(places)) } catch { /* private browsing */ } })
const back = () => step > 0 ? history.back() : (location.hash = 'home')

/** Keeps the menu working if a page breaks. */
class Guard extends Component {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  render() { return this.state.broken ? <main className="w narrow"><h1>This page didn't load</h1><p>Your saved work is still here. Try refreshing the page.</p><div className="btns"><button className="btn" onClick={() => location.reload()}>Refresh</button><a className="btn alt" href="#home">Home</a></div></main> : this.props.children }
}

function App() {
  const { state, problem, dismiss, offer, takeWork } = useStore(), [hash, setHash] = useState(() => location.hash.slice(1)), box = useRef(), last = useRef(null)
  useEffect(() => { const f = () => { visit(); setHash(location.hash.slice(1)) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  const [page, title, at] = route(hash), view = hash.replace(/^((?:chapter-\d|microscope|lab))-(?!words|cards|match).*/, '$1')
  useEffect(() => { document.title = title === 'Home' ? 'Biology practice' : `${title} | Biology practice` }, [title])
  useEffect(() => { countPage(view, title) }, [view, title])
  const ready = !!state
  useEffect(() => {
    if (!ready) return
    const first = last.current === null, y = places[step] ?? 0
    if (first ? y > 0 : returning) scrollTo(0, y)
    else if (!first && view === hash) { scrollTo(0, 0); places[step] = 0 }
    if (!first && last.current !== view) box.current?.focus({ preventScroll: true })
    last.current = view
  }, [hash, ready]) // eslint-disable-line
  const link = (h, t, k = h) => <a href={'#' + h} aria-current={at === k ? 'page' : undefined}>{t}</a>
  return <><a className="skip" href="#main" onClick={e => { e.preventDefault(); box.current?.focus() }}>Skip to content</a>
    <ClearedNote /><header><div className="w">{at !== 'home' && <button className="back" onClick={back}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H5M11 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg>Back</button>}<a className="brand" href="#home"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M8 3h16l6 13-6 13H8L2 16z" fill="#2f8f4e" stroke="#a6e3a1" strokeWidth="2" strokeLinejoin="round" /><circle cx="19" cy="14" r="5" fill="#f472a6" /></svg>Biology</a>
      <nav aria-label="Main">{link('home', 'Home')}{link('quiz', 'Quiz')}{link('guides', 'Guides')}{link('sims', <>Sim<span className="wide">ulator</span>s</>)}{link('games', 'Games')}{state?.user?.teacher ? link('students', 'Students') : link('progress', 'Progress')}</nav><Theme /><div className="me">{SIGN_IN && link('account', state?.user ? state.user.nick : 'Sign in')}</div></div></header>
    {problem && <div className="problem" role="alert"><div className="w"><p>{problem}</p><button className="link" onClick={dismiss}>Close</button></div></div>}
    {offer && <div className="problem offer" role="status"><div className="w"><p>This browser has work from before you signed in. Is it yours?</p><div className="btns"><button className="btn" onClick={() => takeWork(true)}>Yes, add it to my account</button><button className="btn alt" onClick={() => takeWork(false)}>No, delete it</button></div></div></div>}
    <div id="main" ref={box} tabIndex="-1">{state ? <CalculatorProvider allowed={MATH.test(hash)}><Guard key={view}>{page}</Guard></CalculatorProvider> : <p className="w">Loading…</p>}</div>
    <footer><div className="w"><p>Biology study and practice for Chapters 1 to 7.</p><p>{state?.user ? 'Your progress is saved to your account.' : 'Your progress is saved in this browser.'} Google Analytics counts visits.</p><p>Found a bug or a mistake? Post it in the Canvas discussion.</p></div></footer></>
}

createRoot(document.getElementById('root')).render(<StrictMode><StoreProvider><App /></StoreProvider></StrictMode>)
