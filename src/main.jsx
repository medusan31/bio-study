import '@fontsource-variable/figtree'
import './site.css'
import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SIGN_IN } from './data.js'
import { StoreProvider, useStore } from './store.jsx'
import Account from './pages/Account.jsx'
import Guide from './pages/Guide.jsx'
import Home, { Guides, Progress } from './pages/Home.jsx'
import Quiz, { Review } from './pages/Quiz.jsx'
import Students, { Student } from './pages/Students.jsx'
import Crosswords, { Crossword } from './pages/Crosswords.jsx'
import VocabQuiz from './pages/VocabQuiz.jsx'
import Calculator from './parts/Calculator.jsx'
import Theme from './parts/Theme.jsx'
import Sims, { Microscope, Population, Pyramid } from './pages/Sims.jsx'

const PARTS = ['words', 'cards', 'match']

// Pages that can have math on them.
const MATH = /^(quiz|review-|sim-pyramid|sim-population|(chapter-\d|microscope)(?!.*-(words|cards|match)$))/

/** Turns the part of the address after # into [page, title, menu item]. */
function route(h) {
  let m
  if ((m = /^(?:chapter-([2-7])|(microscope))(?:-([a-z\d-]+))?$/.exec(h))) {
    const id = m[1] || 'M', part = PARTS.includes(m[3]) ? m[3] : '', lesson = m[3] && !part ? (m[1] ? `${id}-${m[3]}` : m[3]) : ''
    return [<Guide key={id} id={id} part={part} lesson={lesson} />, m[1] ? 'Chapter ' + id : 'Microscope', 'guides']
  }
  if ((m = /^quiz(?:-([2-7]|weak|new))?$/.exec(h))) return [<Quiz key={h} chapter={/\d/.test(m[1]) ? m[1] : ''} weakOnly={m[1] === 'weak'} fresh={m[1] === 'new'} />, 'Quiz', 'quiz']
  if ((m = /^review-(\d+)$/.exec(h))) return [<Review key={h} t={m[1]} />, 'Quiz review', 'quiz']
  if ((m = /^student-(\w+)$/.exec(h))) return [<Student key={h} uid={m[1]} />, 'Student', 'students']
  if ((m = /^crossword-([\w-]+)$/.exec(h))) return [<Crossword key={h} id={m[1]} />, 'Crossword', 'quiz']
  switch (h) {
    case 'vocab-quiz': return [<VocabQuiz />, 'Vocab quiz', 'quiz']
    case 'crosswords': return [<Crosswords />, 'Crosswords', 'quiz']
    case 'students': return [<Students />, 'Students', 'students']
    case 'guides': return [<Guides />, 'Study guides', 'guides']
    case 'sims': return [<Sims />, 'Simulators', 'sims']
    case 'sim-population': return [<Population />, 'Population growth', 'sims']
    case 'sim-pyramid': return [<Pyramid />, 'Energy pyramid', 'sims']
    case 'sim-microscope': return [<Microscope />, 'Virtual microscope', 'sims']
    case 'progress': return [<Progress />, 'Progress', 'progress']
    case 'account': return [<Account />, 'Account', 'account']
    default: return [<Home />, 'Home', 'home']
  }
}

// Number each page visited in this tab, so Back stays on the site. With nothing to go back to, it goes home.
let step = history.state?.step ?? 0
const visit = () => { step = history.state?.step ?? step + 1; history.replaceState({ step }, '') }
history.replaceState({ step }, '')
const back = () => step > 0 ? history.back() : (location.hash = 'home')

function App() {
  const { state, problem, dismiss, offer, takeWork } = useStore(), [hash, setHash] = useState(() => location.hash.slice(1)), box = useRef(), first = useRef(true)
  useEffect(() => { const f = () => { visit(); setHash(location.hash.slice(1)) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  const [page, title, at] = route(hash), view = hash.replace(/^((?:chapter-\d|microscope))-(?!words|cards|match).*/, '$1')
  useEffect(() => { document.title = title === 'Home' ? 'Biology practice' : `${title} | Biology practice` }, [title])
  useEffect(() => { if (first.current) { first.current = false; return } if (view === hash) scrollTo(0, 0); box.current?.focus({ preventScroll: true }) }, [view]) // eslint-disable-line
  const link = (h, t, k = h) => <a href={'#' + h} aria-current={at === k ? 'page' : undefined}>{t}</a>
  return <><a className="skip" href="#main" onClick={e => { e.preventDefault(); box.current?.focus() }}>Skip to content</a>
    <header><div className="w">{at !== 'home' && <button className="back" onClick={back}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H5M11 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg>Back</button>}<a className="brand" href="#home"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M8 3h16l6 13-6 13H8L2 16z" fill="#2f8f4e" stroke="#a6e3a1" strokeWidth="2" strokeLinejoin="round" /><circle cx="19" cy="14" r="5" fill="#f472a6" /></svg>Biology</a>
      <nav aria-label="Main">{link('home', 'Home')}{link('quiz', 'Quiz')}{link('guides', 'Guides')}{link('sims', 'Simulators')}{state?.user?.teacher ? link('students', 'Students') : link('progress', 'Progress')}</nav><Theme /><div className="me">{SIGN_IN && link('account', state?.user ? state.user.nick : 'Sign in')}</div></div></header>
    {problem && <div className="problem" role="alert"><div className="w"><p>{problem}</p><button className="link" onClick={dismiss}>Close</button></div></div>}
    {offer && <div className="problem offer" role="status"><div className="w"><p>This browser has work from before you signed in. Is it yours?</p><div className="btns"><button className="btn" onClick={() => takeWork(true)}>Yes, add it to my account</button><button className="btn alt" onClick={() => takeWork(false)}>No, delete it</button></div></div></div>}
    <div id="main" ref={box} tabIndex="-1">{state ? page : <p className="w">Loading…</p>}</div>
    {state && MATH.test(hash) && <Calculator />}
    <footer><div className="w"><p>Biology practice for Chapters 2 to 7.</p><p>{state?.user ? 'Your progress is saved to your account.' : 'Your progress is saved in this browser.'}</p></div></footer></>
}

createRoot(document.getElementById('root')).render(<StrictMode><StoreProvider><App /></StoreProvider></StrictMode>)
