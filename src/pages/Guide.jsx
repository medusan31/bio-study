import { Fragment, useEffect, useState } from 'react'
import { activities, guideHash, guides, hasList, isExtra, lessonHash, mainWords, pickWords, vocab, vocabKey } from '../data.js'
import { useStore } from '../store.jsx'
import { CalculatorButton } from '../parts/Calculator.jsx'
import Activity, { MatchRound } from '../parts/Activity.jsx'
import { Climate, Lines } from '../parts/Chart.jsx'
import { Rich, Table } from '../parts/Text.jsx'
import { ExtraToggle, useExtra } from '../parts/Extra.jsx'
import { BiomeButton } from '../parts/Biomes.jsx'
import Elements from '../parts/Elements.jsx'
import { Builder, MacroChart } from '../parts/Macro.jsx'
import { Gallery, FlipQuiz, LabQuestions, ToolQuiz } from '../parts/Lab.jsx'
import { FlipDemo } from './Microscope.jsx'
import scope from '../parts/scope.js'
import { shuffle } from '../../shared/quiz.js'
import { noTwins } from '../../shared/vocab.js'

const SIM = { 'M/Stage': ['scope-practice', 'Try the knobs in Microscope practice'], 'M/View': ['scope-practice', 'Go to Microscope practice'], '5/5.1': ['sim-population', 'Try the population growth simulator'], '5/5.2': ['sim-species', 'Try the species interactions simulator'], '6/6.1': ['sim-species', 'Try the species interactions simulator'], '4/4.2': ['sim-pyramid', 'Try the energy pyramid simulator'] }

function Block({ b }) {
  if (b.ref) return <Activity a={b} />
  switch (b.t) {
    case 'h': return <h4><Rich>{b.x}</Rich></h4>
    case 'p': return <p><Rich>{b.x}</Rich></p>
    case 'ul': return <ul>{b.items.map((x, i) => <li key={i}><Rich>{x}</Rich></li>)}</ul>
    case 'ol': return <ol>{b.items.map((x, i) => <li key={i}><Rich>{x}</Rich></li>)}</ol>
    case 'table': return <Table rows={b.rows} />
    case 'climate': return <Climate {...b} />
    case 'line': return <Lines {...b} />
    case 'biomes': return <div className="btns"><BiomeButton /></div>
    case 'elements': return <Elements />
    case 'macro': return <><MacroChart /><h4>Build one yourself</h4><Builder /><p><a className="btn alt" href="#sim-macromolecules">Answer quick questions on this</a></p></>
    case 'flipdemo': return <FlipDemo />
    case 'flipquiz': return <FlipQuiz />
    case 'tools': return <Gallery lesson={b.lesson} />
    case 'toolquiz': return <ToolQuiz />
    case 'quick': return <LabQuestions set={b.set} />
    case 'scope': return <figure className="scope" dangerouslySetInnerHTML={{ __html: scope }} />
  }
}

function WordList({ words, lessons }) {
  const { state, setVocab } = useStore()
  return <>{lessons.map(l => { const ws = words.filter(w => w.lesson === l.id); return ws.length > 0 && <section key={l.id}><h3 className="sub">{/\d/.test(l.id) && l.id + ' '}{l.title}</h3><dl className="words">{ws.map(w => {
      const k = vocabKey(w), know = state.vocab[k] === 1
      return <div key={k}><dt>{w.term}{isExtra(w) && <em className="extra-tag">Extra</em>}</dt><dd>{w.def}<small>{w.tip}</small></dd><button className={'know' + (know ? ' ok' : '')} aria-pressed={know} aria-label={`I know ${w.term}`} onClick={() => setVocab(k, know ? 0 : 1)}>{know ? 'Known' : 'Mark known'}</button></div>
    })}</dl></section> })}</>
}

function Cards({ words }) {
  const { state, setVocab } = useStore()
  const isKnown = w => state.vocab[vocabKey(w)] === 1, unknown = words.filter(w => !isKnown(w)), main = words.filter(w => !isExtra(w))
  const [deck, setDeck] = useState(() => shuffle(unknown.length ? unknown : words)), [flip, setFlip] = useState(false), [first, setFirst] = useState('term'), [size, setSize] = useState(deck.length)
  const deal = list => { setDeck(shuffle(list)); setSize(list.length); setFlip(false) }
  const w = deck[0]
  const answer = know => { setVocab(vocabKey(w), know ? 1 : 0); setFlip(false); setDeck(know ? deck.slice(1) : [...deck.slice(1), w]) }
  if (!w) return <div className="center"><h3>You got through every card</h3><p>Words you know: {main.filter(isKnown).length} of {main.length}{main.length < words.length && ', not counting extra vocab'}</p><div className="btns">{unknown.length > 0 && <button className="btn" onClick={() => deal(unknown)}>Study the rest</button>}<button className="btn alt" onClick={() => deal(words)}>Go through all {words.length} again</button></div></div>
  const front = first === 'term' ? w.term : w.def, back = first === 'term' ? w.def : w.term
  return <div className="cards"><div className="bar"><span>{deck.length} left of {size}</span><button className="link" onClick={() => { setFirst(first === 'term' ? 'def' : 'term'); setFlip(false) }}>Show {first === 'term' ? 'meanings' : 'words'} first</button></div>
    <button className={'card' + (flip ? ' back' : '')} onClick={() => setFlip(!flip)} aria-live="polite">
      <span className={(flip ? back : front).length < 45 ? 'big' : ''}>{flip ? back : front}</span><small>{flip ? w.tip : 'Tap to flip'}</small></button>
    <div className="btns two"><button className="btn alt" onClick={() => answer(false)}>Still learning</button><button className="btn" onClick={() => answer(true)}>I know it</button></div></div>
}

function Matching({ words }) {
  const deal = () => noTwins(shuffle(words)).slice(0, 6)
  const [round, setRound] = useState(deal), [n, setN] = useState(0)
  return <MatchRound key={n} words={round} onDone={() => { setRound(deal()); setN(n + 1) }} />
}

export default function Guide({ id, part, lesson }) {
  const g = guides.find(g => g.id === id), { state } = useStore(), [extra, setExtra] = useExtra(), all = vocab.filter(v => v.ch === id), words = pickWords(all, extra), M = /\D/.test(id), base = guideHash(id)
  const acts = activities[id], done = acts.filter(a => state.guide[a.ref]?.d).length, main = mainWords(id), known = main.filter(w => state.vocab[vocabKey(w)] === 1).length
  const show = l => document.getElementById('lesson-' + l)?.scrollIntoView(), slug = l => l.id.replace('.', '-').toLowerCase()
  useEffect(() => { if (lesson) show(lesson) }, [lesson, id])
  const tabs = [['', 'Study guide', `${done} of ${acts.length} done`], ['words', 'Vocab list', `${known} of ${main.length} known`], ['cards', 'Flashcards'], ['match', 'Matching']]
  return <main className="w">
    <h1>{M ? g.title : `Chapter ${id}: ${g.title}`}</h1><p className="lead">{g.intro}</p>
    <div className="tabs" role="group" aria-label="Guide or vocab">{tabs.map(([k, t, note]) => <a key={k} href={'#' + base + (k && '-' + k)} aria-current={(part || '') === k ? 'page' : undefined}>{t}{note && <small>{note}</small>}</a>)}</div>
    {!part && <>
      <nav className="jump" aria-label="Lessons">{g.lessons.map(l => <a key={l.id} href={'#' + (M ? `${base}-${slug(l)}` : lessonHash(l.id))} onClick={() => show(slug(l))}>{!M && l.id + ' '}{l.title}</a>)}</nav>
      <div className="helpers"><CalculatorButton /></div>
      {g.lessons.map(l => <section className="les" key={l.id} id={'lesson-' + slug(l)}><h2>{!M && l.id + ' '}{l.title}</h2>
        {l.b.map((b, i) => <Fragment key={i}><Block b={b} /></Fragment>)}
        {SIM[`${id}/${l.id}`] && <div className="btns"><a className="btn alt" href={'#' + SIM[`${id}/${l.id}`][0]}>{SIM[`${id}/${l.id}`][1]}</a><CalculatorButton /></div>}</section>)}
      <div className="next"><a className="btn" href={`#${base}-cards`}>Study the vocab</a>{!M && <a className="btn alt" href={`#quiz-${id}`}>Quiz me on this chapter</a>}</div></>}
    {part && <ExtraToggle words={all} on={extra} onChange={setExtra} />}{part === 'words' && !M && !hasList(id) && <p className="hint">The class vocab list stops at Chapter 5, so this shows every word in the chapter.</p>}
    {part === 'words' && <WordList words={words} lessons={g.lessons} />}
    {part === 'cards' && <Cards key={id + extra} words={words} />}
    {part === 'match' && <Matching key={id + extra} words={words} />}
  </main>
}
