import { useState } from 'react'
import { grade, gradeShort, gradeTyped, normalize } from '../../shared/grade.js'
import { makeItem, similar } from '../../shared/quiz.js'
import { differ, meant } from '../../shared/mixups.js'
import { PAIRS, plain } from '../../shared/vocab.js'
import { askable, ideas, lessonHash, question, skill, terms, words } from '../data.js'
import { useStore } from '../store.jsx'
import { Table, boxClick } from './Text.jsx'

const LEVELS = ['Producer', 'Primary consumer', 'Secondary consumer', 'Tertiary consumer', 'Quaternary consumer']

/**
 * Put species in order: choose one to give it the next open level, or choose it again to take it back.
 * The answer counts once every level is filled. Until then, `part` holds what has been placed.
 */
function Arrange({ q, item, onChange }) {
  const placed = item.a || item.part || q.options.map(() => null), [said, setSaid] = useState('')
  const save = p => onChange(p.includes(null) ? null : p, p)
  const choose = i => {
    const at = placed.indexOf(i), to = at < 0 ? placed.indexOf(null) : at
    save(placed.map((x, n) => n === to ? (at < 0 ? i : null) : x))
    setSaid(at < 0 ? `${q.options[i].text} is now the ${LEVELS[to].toLowerCase()}.` : `${q.options[i].text} was taken back.`)
  }
  return <><p className="hint">Choose the species from the bottom of the food chain to the top, starting with the producer. To move one, choose it again to take it back.</p>
    <div className="arrange"><div role="group" aria-label="Species">{item.order.map(i => { const o = q.options[i], at = placed.indexOf(i)
      return <button key={i} className={'opt sp' + (at < 0 ? '' : ' set')} aria-pressed={at >= 0} onClick={() => choose(i)}><b>{at < 0 ? '' : at + 1}</b><span>{o.text}</span><small>{o.extra && <>{o.extra}, </>}{o.value}</small></button> })}</div>
      <ol className="chain" aria-label="Your order">{placed.map((x, n) => <li key={n} className={x === null ? '' : 'full'}><small>{n + 1}. {LEVELS[n]}</small>{x === null ? <span>{n === placed.indexOf(null) ? 'Choose a species' : ''}</span> : <><b>{q.options[x].text}</b><button aria-label={`Take back ${q.options[x].text}`} onClick={() => choose(x)}>×</button></>}</li>)}</ol></div>
    <p className="sr" role="status">{said}</p>
    {placed.some(x => x !== null) && <button className="link" onClick={() => { save(placed.map(() => null)); setSaid('All species were taken back.') }}>Start over</button>}</>
}

/** Match each term on the left to a choice. Like ordering, it counts once every row is filled. Picking a choice that is used moves it. */
function Match({ q, item, onChange }) {
  const placed = item.a || item.part || q.options.map(() => null)
  const set = (row, v) => { const p = placed.map((x, i) => i === row ? v : x === v ? null : x); onChange(p.includes(null) ? null : p, p) }
  return <><p className="hint">Each choice is used once.</p><div className="matches">{q.options.map((o, row) => <label key={row} className="row"><b>{o.left}</b>
    <select value={placed[row] ?? ''} onChange={e => set(row, e.target.value === '' ? null : +e.target.value)}><option value="">Choose…</option>{item.order.map(i => <option key={i} value={i}>{q.options[i].text}</option>)}</select></label>)}</div></>
}

/**
 * Explanations that open and close. The ones that matter most start open: the right answer, and the student's own answer.
 * Each row is { title, tag, tone, open, body }. Printing shows every explanation.
 */
function Folds({ rows, all }) {
  const start = rows.map(r => !!r.open), [open, setOpen] = useState(start), full = open.every(Boolean)
  return <>{rows.map((r, i) => <div key={i} className={'ch fold ' + (r.tone || '')} onClick={e => boxClick(e, 'button') && setOpen(open.map((o, n) => n === i ? !o : o))}><button aria-expanded={open[i]}><span><b>{r.title}</b>{r.tag && <span className="tag">{r.tag}</span>}</span></button><div className={'why' + (open[i] ? '' : ' shut')}>{r.body}</div></div>)}
    {all && !start.every(Boolean) && <button className="btn alt fold-all" onClick={() => setOpen(full ? start : start.map(() => true))}>{full ? 'Show less' : all}</button>}</>
}
const Wrong = ({ o }) => <><p><b>Why someone might choose it:</b> {o.tempting}</p><p><b className="p">Why it's wrong:</b> {o.wrong}</p></>

/** Why the word a student gave isn't the one asked for. */
export function Mixed({ said, w }) {
  const how = differ(said, w)
  return how ? <p><b>How they differ:</b> {how}</p> : <p><b>{plain(said)}</b> means: {said.def}</p>
}

/** The right matches, with what the student chose for each. */
const Matched = ({ q, item }) => <><Folds key={q.id} all="Explain all matches" rows={q.options.map((o, i) => { const mine = item.a && item.a[i] === i
  return { title: `${o.left}: ${o.text}`, tag: item.a && (mine ? 'You got this one' : `You chose “${q.options[item.a[i]].text}”`), tone: mine ? 'ok' : item.a ? 'no' : '', open: !mine, body: <p>{o.why}</p> } })} />
  <div className="ch"><b>What to remember</b><p>{q.why}</p></div></>

const times = x => x < 10 ? Math.round(x) : Math.round(x / 5) * 5
/** The right chain from bottom to top, with what the student put at each level. */
function Chain({ q, item, ok }) {
  const a = item.a, right = a ? a.filter((x, i) => x === i).length : 0, upside = a?.every((x, i) => x === a.length - 1 - i)
  return <>{a && !ok && <p>{upside ? 'Your order is upside down. The producer has the lowest level, and the top predator has the highest.' : `You put ${right} of ${a.length} species at the right level. The whole chain has to be right to count as correct.`}</p>}
    <ol className="chain answers" aria-label="Correct order, from the bottom of the food chain to the top">{q.options.map((o, i) => { const mine = a && a[i] === i
      return <li key={i} className={'ch ' + (mine ? 'ok' : a ? 'no' : '')}><small>{i + 1}. {LEVELS[i]}</small><b>{o.text}: {o.value}</b>{a && <span className="tag">{mine ? 'You got this one' : `You put ${q.options[a[i]].text} here`}</span>}
        <p>{o.why}{i > 0 && ` That is about ${times(o.amount / q.options[i - 1].amount)} times the level one step below.`}</p></li> })}</ol>
    <div className="ch"><b>Why the level climbs at every step</b><p><b>It gets in with food.</b> Only about 10% of the energy passes to the next level, so each animal has to eat many times its own mass from the level below.</p><p><b>It stays in.</b> The body uses up or gets rid of most of that food, but it can't easily break down this chemical. It builds up in the tissues with every meal.</p><p>{q.why}</p></div>
    <p className="hint">These numbers are realistic but made up for practice.</p></>
}

// The review shows the question on its row, so there it asks for only the table with `as` set to null.
const Prompt = ({ q, as: As = 'h2' }) => <>{As && <As className="ask">{q.q}</As>}{q.table && <Table rows={q.table} />}</>

/** An unanswered question. */
export function Ask({ item, onChange, onEnter, as }) {
  const q = question[item.id]
  if (q.type === 'order') return <><Prompt q={q} as={as} /><Arrange q={q} item={item} onChange={onChange} /></>
  if (q.type === 'match') return <><Prompt q={q} as={as} /><Match q={q} item={item} onChange={onChange} /></>
  const many = q.key ? q.answers[0].split(/[ -]/).length : 1
  return <>{q.key && <p className="hint">Which word or term has this meaning?</p>}<Prompt q={q} as={as} />{q.type === 'mc' && !item.typed
    ? <div role="radiogroup" aria-label="Answer choices">{item.order.map((i, n) => <button key={i} role="radio" aria-checked={item.a === i} className={'opt' + (item.a === i ? ' on' : '')} onClick={() => onChange(i)}><b>{'ABCD'[n]}</b>{q.options[i].text}</button>)}</div>
    : <label className="typed">{item.typed ? q.typed.ask : many > 1 ? `Type the term (${many} words)` : 'Type one word'}<input value={item.a ?? ''} maxLength="40" autoComplete="off" autoCapitalize="off" spellCheck="false" onChange={e => onChange(e.target.value.trim() ? e.target.value : null)} onKeyDown={e => e.key === 'Enter' && item.a && onEnter?.()} /><small>{q.typed?.as === 'number' ? `${q.typed.unit || /percent|charge/.test(q.typed.ask) ? 'You can leave out the unit or symbol' : 'Just the number is fine'}. Commas are optional.` : 'Capitals, plurals and small typos are okay.'}</small></label>}</>
}

/** A multiple choice question that was shown without its choices. What the student typed is matched to a choice when it can be. */
function Typed({ q, a }) {
  const { ok, typo, choice } = a ? gradeShort(q, a, terms) : {}, right = q.options.find(o => o.correct), wrong = !ok && q.options[choice]
  return <>{!ok && <div className="ch no"><b>{a || 'No answer'}</b><span className="tag">Your answer</span>{wrong && <Wrong o={wrong} />}</div>}
    <div className="ch ok"><b>{right.text}</b><span className="tag">{ok ? 'Your answer, correct' : 'Correct answer'}</span>{typo && <p>You typed “{a}.” Check the spelling before a test.</p>}<p><b>Why it's correct:</b> {right.why}</p></div>
    <p className="hint">Incorrect answers people might give:</p>
    <Folds key={q.id} all="See why the others are wrong" rows={q.options.filter(o => !o.correct && o !== wrong).map(o => ({ title: o.text, body: <Wrong o={o} /> }))} /></>
}

/** An answered question, with every choice explained in the order the student saw it. */
export function Explained({ item, ok, as }) {
  const q = question[item.id]
  if (q.type === 'order') return <><Prompt q={q} as={as} /><Chain q={q} item={item} ok={ok} /></>
  if (q.type === 'match') return <><Prompt q={q} as={as} /><Matched q={q} item={item} /></>
  if (item.typed) return <><Prompt q={q} as={as} /><Typed q={q} a={item.a} /></>
  if (q.type === 'mc') return <><Prompt q={q} as={as} /><Folds key={q.id} all="See why the others are wrong" rows={item.order.map((i, n) => {
    const o = q.options[i], mine = item.a === i
    return { title: `${'ABCD'[n]}. ${o.text}`, tag: mine && o.correct ? 'Your answer, correct' : mine ? 'Your answer' : o.correct && 'Correct answer', tone: o.correct ? 'ok' : mine ? 'no' : '', open: mine || o.correct, body: o.correct ? <p><b>Why it's correct:</b> {o.why}</p> : <Wrong o={o} /> }
  })} /></>
  const typo = ok && gradeTyped(q, item.a, terms).typo, w = words.find(x => normalize(plain(x)) === normalize(q.answers[0])), own = !ok && item.a ? q.confused.find(c => normalize(c.term) === normalize(item.a)) : null, said = !ok && item.a && !own ? meant(item.a, words) : null, pair = PAIRS[q.answers[0].toLowerCase()]
  return <><Prompt q={q} as={as} />
    {!ok && <div className="ch no"><b>{item.a || 'No answer'}</b><span className="tag">Your answer</span>{own ? <p>{own.why}</p> : said && w && said !== w && <Mixed said={said} w={w} />}</div>}
    <div className="ch ok"><b>{q.answers[0]}</b><span className="tag">{ok ? 'Your answer, correct' : 'Correct answer'}</span>{typo && <p>You typed “{item.a}.” Check the spelling before a test.</p>}<p><b>Example:</b> {q.why}</p>{pair && <p><b>Also right:</b> {pair}. Either word counts.</p>}</div>
    <Folds key={q.id} rows={q.confused.filter(c => c !== own).map(c => ({ title: `Easy to confuse with: ${c.term}`, body: <p>{c.why}</p> }))} /></>
}

/** Practice on the same skill, one question at a time, inside a review. */
export function Similar({ q, used, link, unsaved }) {
  const { addAttempt } = useStore(), [item, setItem] = useState(null), [shown, setShown] = useState(false), [seen, setSeen] = useState(used)
  const next = () => { const s = similar(askable, q, seen, ideas); setSeen([...seen.filter(id => id !== s.id), s.id]); setItem(makeItem(s)); setShown(false) }
  if (!item) return <button className="btn alt" onClick={next}>Practice a similar question</button>
  const check = () => { setShown(true); addAttempt(item, unsaved) }
  const s = question[item.id], ok = shown && grade(s, item.a, terms).ok
  return <div className="act similar"><p className="meta">Similar question: {skill[q.skill].name}</p>
    {shown ? <><p className={'verdict ' + (ok ? 'good' : 'bad')} role="status">{ok ? 'Correct' : 'Not quite'}</p><Explained item={item} ok={ok} as="h3" /></> : <Ask item={item} onChange={(a, part) => setItem({ ...item, a, part })} onEnter={check} as="h3" />}
    <div className="btns">{shown ? <><button className="btn" onClick={next}>Another one</button>{link && <a className="btn alt" href={'#' + lessonHash(skill[q.skill].lesson)}>Read this in the study guide</a>}</> : <button className="btn" disabled={item.a === null} onClick={check}>Check</button>}</div></div>
}
