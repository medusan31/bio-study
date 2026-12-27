import { useState } from 'react'
import { useStore } from '../store.jsx'
import { Rich, Slash } from './Text.jsx'
import { both } from '../../shared/vocab.js'

// Same shuffled order every visit, so saved answers still line up with what the student saw.
export function steady(list, seed) {
  let h = 7
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) { h = (h * 1103515245 + 12345) >>> 0; const j = (h >>> 8) % (i + 1); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

const Note = ({ children }) => <p className="fb" role="status">{children}</p>

function Select({ value, options, onChange, label, state }) {
  return <select value={value || ''} onChange={e => onChange(e.target.value)} aria-label={label} className={state}>
    <option value="">Choose…</option>{options.map(o => <option key={o}>{o}</option>)}
  </select>
}

function Buttons({ check, show, redo }) {
  return <div className="btns"><button className="btn" onClick={check}>Check</button><button className="btn alt" onClick={show}>Show answers</button>{redo && <button className="btn alt" onClick={redo}>Start over</button>}</div>
}

function Match({ a, s, set }) {
  const order = /^\d+$/.test(a.pairs[0][0]) ? a.pairs.map((_, i) => i) : steady(a.pairs.map((_, i) => i), a.ref + 'r')
  const right = a.pairs.map(p => p[1]), options = steady([...new Set(right)], a.ref), v = s.a || []
  const change = (i, x) => { const n = right.map((_, j) => v[j] || ''); n[i] = x; set({ ...s, a: n, c: 0 }) }
  const k = right.filter((r, i) => v[i] === r).length
  return <>{order.map(i => {
    const ok = v[i] === right[i]
    return <div className="row" key={i}><span><Rich>{a.pairs[i][0]}</Rich></span><Select value={v[i]} options={options} label={a.pairs[i][0]} onChange={x => change(i, x)} state={s.c ? (ok ? 'ok' : 'no') : ''} />{s.c ? <Note>{ok ? 'Correct' : v[i] ? 'Not quite' : 'Choose an answer'}</Note> : null}</div>
  })}
    {s.c ? <Note>{k} of {right.length} correct.</Note> : null}
    <Buttons check={() => set({ ...s, a: v, c: 1, d: s.d || (k === right.length && !s.s ? 1 : 0) })} show={() => set({ ...s, a: right, c: 1, s: 1 })} redo={s.a && (() => set({ d: s.d || 0 }))} />
  </>
}

function Fill({ a, s, set }) {
  let n = -1
  const right = a.lines.flat().filter(p => p.o).map(p => p.o[0]), v = s.a || [], k = right.filter((r, i) => v[i] === r).length
  const change = (i, x) => { const m = right.map((_, j) => v[j] || ''); m[i] = x; set({ ...s, a: m, c: 0 }) }
  return <>{a.lines.map((l, i) => <p className="fill" key={i}>{l.map((p, j) => {
    if (typeof p === 'string') return <Rich key={j}>{p}</Rich>
    const b = ++n
    return <Select key={j} value={v[b]} options={steady(p.o, a.ref + b)} label={`Blank ${b + 1}`} onChange={x => change(b, x)} state={s.c ? (v[b] === right[b] ? 'ok' : 'no') : ''} />
  })}</p>)}
    {s.c ? <Note>{k} of {right.length} correct.</Note> : null}
    <Buttons check={() => set({ ...s, a: v, c: 1, d: s.d || (k === right.length && !s.s ? 1 : 0) })} show={() => set({ ...s, a: right, c: 1, s: 1 })} redo={s.a && (() => set({ d: s.d || 0 }))} />
  </>
}

function Sort({ a, s, set }) {
  const v = s.a || []
  const choose = (i, b) => { const n = a.items.map((_, j) => v[j] || ''); n[i] = b; set({ ...s, a: n, d: s.d || (a.items.every((it, j) => n[j] === it.bin) ? 1 : 0) }) }
  return <>{a.items.map((it, i) => <div className="row" key={i}><span><Rich>{it.x}</Rich></span>
    <div className="bins">{a.bins.map(b => <button key={b} aria-pressed={v[i] === b} className={v[i] === b ? (b === it.bin ? 'ok' : 'no') : ''} onClick={() => choose(i, b)}>{b}</button>)}</div>
    {v[i] ? <Note>{v[i] === it.bin ? <><b>Correct.</b> <Rich>{it.why}</Rich></> : 'Not quite. Try again.'}</Note> : null}</div>)}</>
}

function Order({ a, s, set }) {
  const start = () => { const o = steady(a.steps.map((_, i) => i), a.ref); return o.every((x, i) => x === i) ? o.reverse() : o }
  const o = s.o?.length === a.steps.length ? s.o : start(), k = o.filter((x, i) => x === i).length
  const move = (i, j) => { if (j < 0 || j >= o.length) return; const n = [...o];[n[i], n[j]] = [n[j], n[i]]; set({ ...s, o: n, c: 0 }) }
  return <><ol className="ord">{o.map((x, i) => <li key={x} className={s.c ? (x === i ? 'ok' : 'no') : ''}><span><Rich>{a.steps[x]}</Rich></span>
    <button onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Move up: ${a.steps[x]}`}>↑</button><button onClick={() => move(i, i + 1)} disabled={i === o.length - 1} aria-label={`Move down: ${a.steps[x]}`}>↓</button></li>)}</ol>
    {s.c ? <Note>{k === o.length ? 'Everything is in the correct order.' : `${k} of ${o.length} are in the right place.`}</Note> : null}
    <Buttons check={() => set({ ...s, o, c: 1, d: s.d || (k === o.length && !s.s ? 1 : 0) })} show={() => set({ ...s, o: a.steps.map((_, i) => i), c: 1, s: 1 })} redo={s.o && (() => set({ d: s.d || 0 }))} />
  </>
}

function Pick({ a, s, set }) {
  return steady(a.options.map((_, i) => i), a.ref).map(i => {
    const o = a.options[i], on = s.i === i
    return <div key={i}><button className={'opt ' + (on ? (o.ok ? 'ok' : 'no') : '')} aria-pressed={on} onClick={() => set({ ...s, i, d: s.d || (o.ok ? 1 : 0) })}><Rich>{o.x}</Rich></button>
      {on && <Note><b>{o.ok ? 'Correct.' : 'Not quite.'}</b> <Rich>{o.why}</Rich></Note>}</div>
  })
}

function Think({ a, s, set }) {
  return <><textarea rows="3" aria-label="Your answer" placeholder="Type or think through your answer first" maxLength="2000" value={s.x || ''} onChange={e => set({ ...s, x: e.target.value })} />
    <div className="btns"><button className="btn alt" aria-expanded={!!s.s} onClick={() => set({ ...s, s: s.s ? 0 : 1, d: 1 })}>{s.s ? 'Hide' : 'Show'} a sample answer</button></div>
    {s.s ? <Note><Rich>{a.answer}</Rich></Note> : null}</>
}

const KINDS = { match: Match, fill: Fill, sort: Sort, order: Order, pick: Pick, think: Think }

export default function Activity({ a }) {
  const { state, setGuide } = useStore(), Kind = KINDS[a.t], s = state.guide[a.ref] || {}
  return <div className="act"><h4 className="act-title">{a.title}{s.d ? <span className="done">Done</span> : null}</h4><Kind a={a} s={s} set={v => setGuide(a.ref, v)} /></div>
}

/** A matching round for vocab: tap a word, then its meaning. */
export function MatchRound({ words, onDone }) {
  const [defs] = useState(() => [...words].sort(() => Math.random() - .5))
  const [on, setOn] = useState(null), [won, setWon] = useState([]), [miss, setMiss] = useState(null), [misses, setMisses] = useState(0)
  const guess = d => {
    if (!on || won.includes(d.term)) return
    if (d.term === on) { setWon([...won, on]); setOn(null); setMiss(null) } else { setMiss(d.term); setMisses(misses + 1) }
  }
  const over = won.length === words.length
  return <><p role="status" className="hint">{over ? (misses ? `All matched, with ${misses} ${misses === 1 ? 'miss' : 'misses'}.` : 'All matched with no misses.') : miss ? 'Not that one. Try another meaning.' : on ? `Now choose the meaning of “${both({ term: on })}.”` : 'Choose a word, then its meaning.'}</p>
    <div className="pairs"><div>{words.map(w => <button key={w.term} className={'opt word ' + (won.includes(w.term) ? 'ok' : on === w.term ? 'on' : '')} aria-pressed={on === w.term} disabled={won.includes(w.term)} onClick={() => { setOn(w.term); setMiss(null) }}><span><Slash>{both(w)}</Slash></span></button>)}</div>
      <div>{defs.map(d => <button key={d.term} className={'opt ' + (won.includes(d.term) ? 'ok' : miss === d.term ? 'no' : '')} disabled={won.includes(d.term)} onClick={() => guess(d)}>{d.def}</button>)}</div></div>
    {over && <button className="btn" onClick={onDone}>New round</button>}</>
}
