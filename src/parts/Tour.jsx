import { useEffect, useRef, useState } from 'react'

function Question() {
  const [a, setA] = useState(null), choices = [['A producer', 'Yes. Grass makes its own food from sunlight.'], ['A consumer', 'Consumers eat other living things. Grass makes its own food.']]
  return <><p><b>Try one: What is grass in a food chain?</b></p>{choices.map(([t, why], i) => <button key={t} className={'opt' + (a === i ? i ? ' no' : ' ok' : '')} aria-pressed={a === i} onClick={() => setA(i)}><b>{'AB'[i]}</b>{t}</button>)}<p className="tour-say" role="status">{a === null ? 'Pick an answer to see how it works.' : choices[a][1]}</p></>
}

function Flashcard() {
  const [flip, setFlip] = useState(false)
  return <button className={'tour-card' + (flip ? ' back' : '')} onClick={() => setFlip(!flip)}><b>{flip ? 'The area where an organism lives' : 'Habitat'}</b><small>{flip ? 'Tap to flip it back' : 'Try it: tap to flip'}</small></button>
}

const Squares = () => <div className="tour-squares" role="img" aria-label="A crossword row with A, T, O filled in and one square left">{['A', 'T', 'O', ''].map((c, i) => <span key={i} className={c ? '' : 'at'}>{c}</span>)}</div>

const PARTS = [
  ['Quizzes', 'Pick your chapters and how many questions you want. Every answer choice has an explanation, so a wrong answer still teaches you something.', Question, 'quiz', 'Set up a quiz'],
  ['Vocab', 'Each chapter has a word list, flashcards and a matching game. The vocab quiz makes you type the words from memory.', Flashcard, 'vocab-quiz', 'Open the vocab quiz'],
  ['Crosswords', 'Click a square and type. Finals study makes a new puzzle every time. If you get stuck, the Help menu can check or reveal letters.', Squares, 'crosswords', 'See the crosswords'],
  ['Study guides', 'Read a lesson, then do the activities in it: drag steps into order, sort, match and fill in blanks. The site keeps track of which ones you finish.', null, 'guides', 'Open the study guides'],
  ['Simulators', 'Move a slider and watch what changes. You can grow a population, build molecules, see how two species affect each other and more.', null, 'sims', 'Try a simulator'],
  ['Microscope and lab', 'Turn the focus and stage knobs, and see why the slide and the image move opposite ways. There is also a guide to lab equipment and safety.', null, 'scope-practice', 'Try the microscope'],
  ['Games', 'Race the clock, climb a food chain or grow a garden by guessing letters. The games use the same vocab and questions, so playing is studying.', null, 'games', 'Pick a game'],
  ['Progress', 'See your past quizzes and how you do on each topic. Topics you miss become weak spots, and you can practice just those. It\'s all saved in this browser.', null, 'progress', 'See your progress'],
]

/** A short tour on the home page. It opens only when asked, and any part can be skipped. */
export default function Tour({ close }) {
  const [at, setAt] = useState(0), box = useRef(), head = useRef(), [title, text, Demo, hash, go] = PARTS[at], last = at === PARTS.length - 1
  useEffect(() => { box.current.scrollIntoView({ block: 'nearest' }); head.current.focus({ preventScroll: true }) }, [])
  const show = i => { setAt(i); head.current.focus({ preventScroll: true }) }
  return <section className="tour" ref={box} aria-label="Quick tour" onKeyDown={e => e.key === 'Escape' && close()}>
    <div className="tour-top"><span>Quick tour: {at + 1} of {PARTS.length}</span><button className="link" onClick={close}>Close tour</button></div>
    <div className="tour-parts" role="group" aria-label="Jump to a part">{PARTS.map(([t], i) => <button key={t} aria-current={i === at ? 'step' : undefined} className={i === at ? 'on' : ''} onClick={() => show(i)}>{t}</button>)}</div>
    <div className="tour-body"><div><h2 ref={head} tabIndex="-1">{title}</h2><p>{text}</p><p><a href={'#' + hash}>{go}</a></p></div>{Demo && <div className="tour-demo"><Demo key={at} /></div>}</div>
    <div className="btns">{at > 0 && <button className="btn alt" onClick={() => show(at - 1)}>Previous</button>}<button className="btn" onClick={() => last ? close() : show(at + 1)}>{last ? 'Finish' : 'Next'}</button></div></section>
}
