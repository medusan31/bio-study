import { useState } from 'react'
import { shuffle } from '../../shared/quiz.js'
import { plain } from '../../shared/vocab.js'
import { labQuestions, vocab } from '../data.js'
import { QuickQuestions } from './Macro.jsx'

// Each drawing is 100 by 100. The classes g, w, m, r and y are glass, water, metal, red and yellow.
const PICS = {
  'Beaker': <><path className="g" d="M22 18h52l6-5v8l-4 4v56q0 7-7 7H29q-7 0-7-7z" /><path className="w" d="M24 52h50v28q0 6-6 6H30q-6 0-6-6z" /><path d="M24 40h12M24 52h16M24 64h12M24 76h16" /></>,
  'Erlenmeyer flask': <><path className="g" d="M40 12h20v26l22 42q4 9-6 9H24q-10 0-6-9l22-42z" /><path className="w" d="M31 58h38l12 23q2 6-5 6H24q-7 0-5-6z" /><path d="M36 12h28" /></>,
  'Graduated cylinder': <><path className="g" d="M40 8h22v76H38V12l-5-4z" /><path className="w" d="M39 40q11 6 22 0v43H39z" /><path d="M39 22h8M39 31h12M39 40h8M39 49h12M39 58h8M39 67h12M39 76h8" /><path className="m" d="M26 84h48v7H26z" /></>,
  'Test tube': <><path className="g" d="M40 12h20v64q0 12-10 12T40 76z" /><path className="w" d="M42 46h16v30q0 10-8 10t-8-10z" /><path d="M35 12h30" strokeWidth="5" /></>,
  'Test tube rack': <>{[24, 44, 64].map((x, i) => <g key={x}><path className="g" d={`M${x} 18h12v52q0 7-6 7t-6-7z`} /><path className={i === 1 ? 'r' : 'w'} d={`M${x + 1} ${40 + i * 6}h10v29q0 6-5 6t-5-6z`} /></g>)}<path className="y" d="M12 34h76v8H12zM12 80h76v8H12zM12 34h7v54h-7zM81 34h7v54h-7z" /></>,
  'Pipette (dropper)': <g transform="rotate(35 50 50)"><path className="r" d="M41 14q0-10 9-10t9 10v18H41z" /><path className="g" d="M44 32h12v36l-4 22h-4l-4-22z" /><path className="w" d="M45 56h10v12l-4 20h-2l-4-20z" /></g>,
  'Petri dish': <><ellipse className="g" cx="50" cy="62" rx="40" ry="17" /><path className="g" d="M10 50v12a40 17 0 0 0 80 0V50" /><ellipse className="y" cx="50" cy="50" rx="40" ry="17" /><g className="r"><circle cx="36" cy="48" r="4" /><circle cx="54" cy="56" r="5" /><circle cx="64" cy="45" r="3" /><circle cx="46" cy="42" r="2.5" /></g></>,
  'Funnel': <><path className="g" d="M12 20h76L57 56v34l-14-8V56z" /><ellipse className="g" cx="50" cy="20" rx="38" ry="8" /></>,
  'Hot plate': <><path className="m" d="M14 48h72v9H14z" /><path className="g" d="M10 57h80v28H10z" /><circle cx="30" cy="71" r="7" /><path d="M30 71v-6" /><circle className="r" cx="68" cy="71" r="4" /><path className="none" d="M32 40q-6-7 0-14t0-14M50 40q-6-7 0-14t0-14M68 40q-6-7 0-14t0-14" stroke="var(--pink)" /></>,
  'Thermometer': <><path className="g" d="M43 14q0-8 7-8t7 8v50a14 14 0 1 1-14 0z" /><circle className="r" cx="50" cy="76" r="9" /><path className="r" d="M47 34h6v38h-6z" /><path d="M62 20h10M62 30h6M62 40h10M62 50h6M62 60h10" /></>,
  'Balance': <><path className="m" d="M20 34h60l5 8H15z" /><path className="g" d="M12 42h76l6 38q0 6-6 6H12q-6 0-6-6z" /><path className="w" d="M28 54h44v18H28z" /><text x="50" y="68" textAnchor="middle">5.00 g</text><path className="y" d="M40 20h20v14H40z" /></>,
  'Tongs': <path className="none" d="M50 12C34 24 34 44 46 56S34 84 28 90M50 12c16 12 16 32 4 44s12 28 18 34" strokeWidth="6" />,
  'Forceps': <><path className="m" d="M46 8h8l10 46-10 38-2-1 5-37-7-34-7 34 5 37-2 1-10-38z" /><path d="M36 44l5 1M35 50l6 1M64 44l-5 1M65 50l-6 1" /></>,
  'Microscope slide': <g transform="rotate(-14 50 50)"><path className="g" d="M6 34h88v32H6z" /><path className="m" d="M6 34h20v32H6z" /></g>,
  'Cover slip': <><g transform="rotate(-14 50 58)" opacity=".5"><path className="g" d="M6 44h88v32H6z" /></g><ellipse className="w" cx="52" cy="59" rx="14" ry="9" /><path className="g" d="M34 48l24-22 22 12-22 24z" strokeWidth="4" /></>,
  'Safety goggles': <><path className="none" d="M10 46Q2 40 4 28M90 46q8-6 6-18" strokeWidth="6" /><path className="g" d="M10 40q0-10 10-10h60q10 0 10 10v18q0 12-14 12-14 0-20-10-6-6-12 0-6 10-20 10-14 0-14-12z" strokeWidth="5" /><path d="M22 42l10-6M60 42l10-6" /></>,
  'Gloves': <><path className="w" d="M30 92V62L18 48q-3-6 3-7l11 9V20q0-5 5-5t5 5v20V12q0-5 5-5t5 5v28-24q0-5 5-5t5 5v26-16q0-5 5-5t5 5v36q0 10-6 18v12z" /><path d="M30 82h36" /></>,
  'Lab apron': <><path className="none" d="M38 26q12-28 24 0" /><path className="y" d="M36 24h28v22l16 8v36H20V54l16-8z" /><path d="M38 64h24v14H38zM20 54L8 60M80 54l12 6" fill="none" /></>,
  'Eyewash station': <><path className="none" d="M36 46Q34 14 24 22M64 46q2-32 12-24" stroke="#2f86b5" strokeWidth="5" /><path className="y" d="M10 50h80q-6 22-32 22H42Q16 72 10 50z" /><path className="m" d="M44 72h12v18H44zM32 44h8v8h-8zM60 44h8v8h-8z" /></>,
  'Safety shower': <><path className="none" d="M80 92V12H42v12" strokeWidth="6" /><path className="y" d="M24 38q0-14 18-14t18 14z" /><path className="none" d="M28 46l-4 12M37 46l-2 12M47 46l2 12M56 46l4 12M26 66l-3 12M36 66l-1 12M48 66l1 12M58 66l3 12" stroke="#2f86b5" /><path className="none" d="M68 12v22" /><path className="r" d="M61 34h14l-7 12z" /></>,
  'Fire blanket': <><path className="r" d="M26 10h48v34H26z" /><text x="50" y="25" textAnchor="middle" className="wt">FIRE</text><text x="50" y="37" textAnchor="middle" className="wt s">BLANKET</text><path className="m" d="M30 44h40l8 42q-7 6-14 0t-14 0-14 0-14 0z" /><path d="M40 48l-3 34M50 48v34M60 48l3 34" /></>,
  'Fire extinguisher': <><path className="r" d="M34 40q0-12 16-12t16 12v46q0 6-6 6H40q-6 0-6-6z" /><path className="m" d="M44 18h12v12H44zM40 10l28 4v5H42z" /><path className="none" d="M44 24Q18 20 20 58" strokeWidth="5" /><path className="m" d="M16 58h8l3 14H13z" /><path className="g" d="M41 50h18v20H41z" /></>,
}
const TOOLS = vocab.filter(v => PICS[v.term])
const Pic = ({ of, hide }) => <svg className="tool" viewBox="0 0 100 100" role="img" aria-label={hide ? 'A piece of lab equipment to name' : `Drawing of: ${plain(of)}`}>{PICS[of.term]}</svg>

export const Gallery = ({ lesson }) => <ul className="tools">{TOOLS.filter(t => t.lesson === lesson).map(t => <li key={t.term}><Pic of={t} /><div><b>{t.term}</b><p>{t.def}</p></div></li>)}</ul>

const near = (t, n) => { const rest = shuffle(TOOLS.filter(x => x !== t)); return shuffle([t, ...[...rest.filter(x => x.lesson === t.lesson), ...rest.filter(x => x.lesson !== t.lesson)].slice(0, n)]) }
const ROUND = 8
/** Name a tool from its picture, or pick the picture from what it does. Every other question switches. */
export function ToolQuiz() {
  const [n, setN] = useState(0)
  return <Rounds key={n} title="Name that equipment" deal={() => shuffle(TOOLS).slice(0, ROUND).map((t, i) => ({ t, by: i % 2 ? 'job' : 'pic', choices: near(t, 3) }))} again={() => setN(n + 1)}
    ask={({ t, by }) => by === 'pic' ? <><h4 className="ask">What is this called?</h4><Pic of={t} hide /></> : <h4 className="ask">Which one is this? {t.def}</h4>}
    right={q => q.choices.indexOf(q.t)} pics={q => q.by === 'job'} choice={(q, c, shown) => q.by === 'pic' ? plain(c) : <><Pic of={c} hide={!shown} />{shown && <span>{plain(c)}</span>}</>}
    why={({ t }, c) => <>{c !== t && <>That is a <b>{plain(c).toLowerCase()}</b>. </>}<b>{plain(t)}:</b> {t.def} {t.tip}</>} />
}

/** A set of questions with four choices each. It keeps score but isn't saved, so it never changes a student's progress. */
function Rounds({ title, deal, ask, right, choice, why, again, pics }) {
  const [list] = useState(deal), [at, setAt] = useState(0), [a, setA] = useState(null), [good, setGood] = useState(0), [done, setDone] = useState(false), q = list[at], r = right(q), shown = a !== null
  if (done) return <section className="act free"><h3 className="act-title">{title}</h3><p role="status"><b>You got {good} of {list.length} right.</b></p><div className="btns"><button autoFocus className="btn" onClick={again}>New set</button></div></section>
  return <section className="act free"><h3 className="act-title">{title}<span className="done">{at + 1} of {list.length}</span></h3>{ask(q)}
    <div className={pics(q) ? 'pick-pics' : ''} role="group" aria-label="Answer choices">{q.choices.map((c, i) => <button key={i} aria-label={pics(q) && !shown ? `Picture ${'ABCD'[i]}` : undefined} disabled={shown} className={'opt' + (shown ? i === r ? ' ok' : i === a ? ' no' : '' : '')} onClick={() => { setA(i); if (i === r) setGood(good + 1) }}><b>{'ABCD'[i]}</b>{choice(q, c, shown)}</button>)}</div>
    {shown && <div role="status"><p className={'verdict ' + (a === r ? 'good' : 'bad')}>{a === r ? 'Correct' : 'Not quite'}</p><p>{why(q, q.choices[a])}</p></div>}
    {shown && <div className="btns"><button autoFocus className="btn" onClick={() => { if (at + 1 < list.length) { setAt(at + 1); setA(null) } else setDone(true) }}>{at + 1 < list.length ? 'Next' : 'See score'}</button></div>}</section>
}

// How a picture could be turned. Only the last one matches what a microscope does.
const TURNS = { same: 'The same way up', mirror: 'Backward only', flip: 'Upside down only', both: 'Upside down and backward' }, HOW = { same: '', mirror: 'scale(-1 1)', flip: 'scale(1 -1)', both: 'scale(-1 -1)' }
const Letter = ({ c, how = 'same', round }) => <svg className="tool" viewBox="-50 -50 100 100" role="img" aria-label={round ? `The letter ${c}: ${TURNS[how].toLowerCase()}` : `The letter ${c} on the slide`}>{round ? <circle className="lens" r="46" /> : <rect className="g" x="-48" y="-32" width="96" height="64" rx="4" />}<g transform={HOW[how]}><text y="17" textAnchor="middle" className="big">{c}</text></g></svg>
const SIDES = ['left', 'right', 'up', 'down'], AT = { left: [-28, 0], right: [28, 0], up: [0, -28], down: [0, 28] }, PLACE = { left: 'too far to the left', right: 'too far to the right', up: 'too close to the top', down: 'too close to the bottom' }
const SLIDE = { left: 'Slide it left', right: 'Slide it right', up: 'Slide it away from you', down: 'Slide it toward you' }, OPP = { left: 'right', right: 'left', up: 'down', down: 'up' }
/** Practice with the turned-around view: how a letter looks, and which way to move the slide. */
export function FlipQuiz() {
  const [n, setN] = useState(0)
  const deal = () => { const letters = shuffle([...'FRGJPLKe']), sides = shuffle(SIDES); return Array.from({ length: 8 }, (_, i) => i % 2 ? { side: sides[(i - 1) / 2], choices: SIDES } : { c: letters[i / 2], choices: shuffle(Object.keys(TURNS)) }) }
  return <Rounds key={n} title="Practice with the flipped view" deal={deal} again={() => setN(n + 1)} pics={q => !!q.c}
    ask={q => q.c ? <><h4 className="ask">This is on the slide. What do you see in the eyepiece?</h4><Letter c={q.c} /></> : <><h4 className="ask">In the eyepiece, the cell is {PLACE[q.side]}. How should you move the slide to center it?</h4><svg className="tool" viewBox="-50 -50 100 100" role="img" aria-label={`A cell ${PLACE[q.side]} in the view`}><circle className="lens" r="46" /><path className="none" d="M-6 0H6M0-6V6" /><ellipse className="r" cx={AT[q.side][0]} cy={AT[q.side][1]} rx="9" ry="7" /></svg></>}
    right={q => q.choices.indexOf(q.c ? 'both' : q.side)} choice={(q, c) => q.c ? <Letter c={q.c} how={c} round /> : SLIDE[c]}
    why={q => q.c ? 'The lenses turn the image halfway around, so it is upside down and backward.' : `The image moves the opposite way. When you move the slide ${{ up: 'away from you', down: 'toward you' }[q.side] || q.side}, the cell moves ${OPP[q.side]} in your view, to the center.`} />
}

/** Written questions about the microscope view or lab safety. They aren't part of the quizzes or a student's topics. */
export const LabQuestions = ({ set }) => <QuickQuestions ids={labQuestions.filter(q => q.skill === set).map(q => q.id)} count={false} as="h3" />
