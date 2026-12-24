import { useState } from 'react'
import { gradeTyped } from '../../shared/grade.js'
import { makeItem, similar } from '../../shared/quiz.js'
import { lessonHash, question, questions, skill, terms } from '../data.js'
import { useStore } from '../store.jsx'
import { Table } from './Text.jsx'

const Prompt = ({ q, as: As = 'h2' }) => <><As className="ask">{q.q}</As>{q.table && <Table rows={q.table} />}</>

/** An unanswered question. */
export function Ask({ item, onChange, onEnter, as }) {
  const q = question[item.id]
  return <><Prompt q={q} as={as} />{q.type === 'mc'
    ? <div role="radiogroup" aria-label="Answer choices">{item.order.map((i, n) => <button key={i} role="radio" aria-checked={item.a === i} className={'opt' + (item.a === i ? ' on' : '')} onClick={() => onChange(i)}><b>{'ABCD'[n]}</b>{q.options[i].text}</button>)}</div>
    : <label className="typed">Type one word<input value={item.a ?? ''} maxLength="40" autoComplete="off" autoCapitalize="off" spellCheck="false" onChange={e => onChange(e.target.value.trim() ? e.target.value : null)} onKeyDown={e => e.key === 'Enter' && item.a && onEnter?.()} /><small>Capitals, plurals and small typos are okay.</small></label>}</>
}

/** An answered question, with every choice explained in the order the student saw it. */
export function Explained({ item, ok, as }) {
  const q = question[item.id]
  if (q.type === 'mc') return <><Prompt q={q} as={as} />{item.order.map((i, n) => {
    const o = q.options[i], mine = item.a === i
    return <div key={i} className={'ch' + (o.correct ? ' ok' : mine ? ' no' : '')}><b>{'ABCD'[n]}. {o.text}</b>{(mine || o.correct) && <span className="tag">{mine && o.correct ? 'Your answer, correct' : mine ? 'Your answer' : 'Correct answer'}</span>}
      {o.correct ? <p><b>Why it's correct:</b> {o.why}</p> : <><p><b>Why someone might choose it:</b> {o.tempting}</p><p><b className="p">Why it's wrong:</b> {o.wrong}</p></>}</div>
  })}</>
  const typo = ok && gradeTyped(q, item.a, terms).typo
  return <><Prompt q={q} as={as} />
    {!ok && <div className="ch no"><b>{item.a || 'No answer'}</b><span className="tag">Your answer</span></div>}
    <div className="ch ok"><b>{q.answers[0]}</b><span className="tag">{ok ? 'Your answer, correct' : 'Correct answer'}</span>{typo && <p>You typed “{item.a}.” Check the spelling before a test.</p>}<p><b>Why it's correct:</b> {q.why}</p></div>
    {q.confused.map(c => <div className="ch" key={c.term}><b>Often confused with: {c.term}</b><p>{c.why}</p></div>)}</>
}

/** Practice on the same skill, one question at a time, inside a review. */
export function Similar({ q, used, link }) {
  const { addAttempt } = useStore(), [item, setItem] = useState(null), [shown, setShown] = useState(false), [seen, setSeen] = useState(used)
  const next = () => { const s = similar(questions, q, seen); setSeen([...seen.filter(id => id !== s.id), s.id]); setItem(makeItem(s)); setShown(false) }
  if (!item) return <button className="btn alt" onClick={next}>Practice a similar question</button>
  const check = () => { setShown(true); addAttempt(item) }
  const s = question[item.id], ok = shown && (s.type === 'mc' ? !!s.options[item.a]?.correct : gradeTyped(s, item.a, terms).ok)
  return <div className="act similar"><p className="meta">Similar question: {skill[q.skill].name}</p>
    {shown ? <><p className={'verdict ' + (ok ? 'good' : 'bad')} role="status">{ok ? 'Correct' : 'Not quite'}</p><Explained item={item} ok={ok} as="h3" /></> : <Ask item={item} onChange={a => setItem({ ...item, a })} onEnter={check} as="h3" />}
    <div className="btns">{shown ? <><button className="btn" onClick={next}>Another one</button>{link && <a className="btn alt" href={'#' + lessonHash(skill[q.skill].lesson)}>Read this in the study guide</a>}</> : <button className="btn" disabled={item.a === null} onClick={check}>Check</button>}</div></div>
}
