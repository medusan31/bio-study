import { useEffect, useRef, useState } from 'react'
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

/** Steps to put in order. Drag with a mouse from anywhere on a step, or by the handle on a touch screen so the page can still scroll.
    Choosing a handle and then another step works too, and so do the arrow keys. */
function Order({ a, s, set }) {
  const start = () => { const o = steady(a.steps.map((_, i) => i), a.ref); return o.every((x, i) => x === i) ? o.reverse() : o }
  const o = s.o?.length === a.steps.length ? s.o : start(), k = o.filter((x, i) => x === i).length
  const list = useRef(), stop = useRef(), dragged = useRef(false), [drag, setDrag] = useState(null), [held, setHeld] = useState(null)
  const move = (i, j) => { setHeld(null); if (j < 0 || j >= o.length || i === j) return; const n = [...o]; n.splice(j, 0, ...n.splice(i, 1)); set({ ...s, o: n, c: 0 }) }
  useEffect(() => () => stop.current?.(), [])
  const grab = (e, i) => {
    dragged.current = false
    if (e.button || !e.isPrimary || (e.pointerType === 'touch' && !e.target.closest('.grip'))) return
    const boxes = [...list.current.children].map(x => x.getBoundingClientRect()), top = e.clientY, from = scrollY, me = boxes[i]
    let y = top, to = i, on = false, frame
    const place = () => {
      const by = y - top + scrollY - from
      to = i
      boxes.forEach((b, j) => { const mid = b.top + b.height / 2; if (j > i && me.bottom + by > mid) to = j; if (j < i && me.top + by < mid && to >= i) to = j })
      setDrag({ i, to, by, size: me.height + 6 })
    }
    const scroll = () => { const d = y < 50 ? -8 : y > innerHeight - 50 ? 8 : 0; if (d) { scrollBy({ top: d, behavior: 'instant' }); place() } frame = requestAnimationFrame(scroll) }
    const go = e => { y = e.clientY; if (!on && Math.abs(y - top) < 5) return; if (!on) { on = dragged.current = true; setHeld(null); frame = requestAnimationFrame(scroll) } place() }
    const end = () => { stop.current(); if (on) { move(i, to); setTimeout(() => { dragged.current = false }) } }
    const key = e => e.key === 'Escape' && stop.current()
    stop.current = () => { cancelAnimationFrame(frame); setDrag(null); removeEventListener('pointermove', go); removeEventListener('pointerup', end); removeEventListener('pointercancel', stop.current); removeEventListener('keydown', key); stop.current = null }
    addEventListener('pointermove', go); addEventListener('pointerup', end); addEventListener('pointercancel', stop.current); addEventListener('keydown', key)
  }
  const click = (e, i) => { if (dragged.current) { dragged.current = false; return } if (held !== null) move(held, i); else if (e.target.closest('.grip')) setHeld(i) }
  const keys = (e, i) => { const j = i + { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (j >= 0 && j < o.length) { const grip = e.currentTarget; e.preventDefault(); move(i, j); requestAnimationFrame(() => document.activeElement === document.body && grip.focus()) } }
  const shift = i => !drag ? undefined : { transform: `translateY(${i === drag.i ? drag.by : i > drag.i && i <= drag.to ? -drag.size : i < drag.i && i >= drag.to ? drag.size : 0}px)` }
  return <><p className="hint" role="status">{held !== null ? 'Now choose the place it should go.' : 'Drag these into order, with the first one at the top.'}</p>
    <ol className={'ord drag' + (drag ? ' moving' : '')} ref={list}>{o.map((x, i) => <li key={x} style={shift(i)} className={(s.c ? (x === i ? 'ok' : 'no') : '') + (drag?.i === i || held === i ? ' up' : '')} onPointerDown={e => grab(e, i)} onClick={e => click(e, i)}><b className="place">{i + 1}</b><span><Rich>{a.steps[x]}</Rich></span>
      <button className="grip" aria-pressed={held === i} onKeyDown={e => keys(e, i)} aria-label={`Move step ${i + 1}: ${a.steps[x]}. Use the up and down arrow keys.`}><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M3 6h14M3 10h14M3 14h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></button></li>)}</ol>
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
    <div className="btns"><button className="btn alt" aria-expanded={!!s.s} onClick={() => set({ ...s, s: s.s ? 0 : 1, d: 1 })}>{s.s ? 'Hide the sample answer' : 'Show a sample answer'}</button></div>
    {s.s ? <Note><Rich>{a.answer}</Rich></Note> : null}</>
}

const KINDS = { match: Match, fill: Fill, sort: Sort, order: Order, pick: Pick, think: Think }

export default function Activity({ a }) {
  const { state, setGuide } = useStore(), Kind = KINDS[a.t], s = state.guide[a.ref] || {}
  return <div className="act"><h4 className="act-title">{a.title}{s.d ? <span className="done">Done</span> : null}</h4><Kind a={a} s={s} set={v => setGuide(a.ref, v)} /></div>
}

const WIRES = '(min-width:821px) and (pointer:fine)'

/** A matching round for vocab. Start from either side. With a mouse, wires can be dragged between the two sides. */
export function MatchRound({ words, onDone }) {
  const [defs] = useState(() => [...words].sort(() => Math.random() - .5)), [wires, setWires] = useState(() => matchMedia(WIRES).matches)
  const [on, setOn] = useState(null), [won, setWon] = useState([]), [miss, setMiss] = useState(null), [misses, setMisses] = useState(0)
  const box = useRef(), stop = useRef(), dragged = useRef(false), [ends, setEnds] = useState({}), [pull, setPull] = useState(null)
  const id = (side, term) => side + term, over = won.length === words.length
  useEffect(() => {
    const m = matchMedia(WIRES), flip = () => setWires(m.matches)
    const measure = () => { const at = box.current.getBoundingClientRect(); setEnds(Object.fromEntries([...box.current.querySelectorAll('[data-side]')].map(e => { const r = e.getBoundingClientRect(); return [id(e.dataset.side, e.dataset.term), [(e.dataset.side === 'word' ? r.right : r.left) - at.left, r.top + r.height / 2 - at.top]] }))) }
    const seen = new ResizeObserver(measure)
    seen.observe(box.current); box.current.querySelectorAll('[data-side]').forEach(e => seen.observe(e)); m.addEventListener('change', flip)
    return () => { seen.disconnect(); m.removeEventListener('change', flip); stop.current?.() }
  }, [])
  const join = (from, to) => {
    if (from.term === to.term) { setWon(w => [...w, to.term]); setOn(null); setMiss(null) } else { setMiss(to); setMisses(n => n + 1) }
  }
  const choose = (side, term) => {
    if (dragged.current) { dragged.current = false; return }
    if (on && on.side !== side) return join(on, { side, term })
    setMiss(null); setOn(on?.term === term ? null : { side, term })
  }
  const grab = (e, side, term) => {
    dragged.current = false
    if (!wires || e.button || e.pointerType === 'touch') return
    const x = e.clientX, y = e.clientY
    let going = false
    const target = e => { const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-side]'); return t && box.current.contains(t) && !t.disabled && t.dataset.side !== side ? { side: t.dataset.side, term: t.dataset.term } : null }
    const go = e => {
      if (!going && Math.hypot(e.clientX - x, e.clientY - y) < 6) return
      if (!going) { going = dragged.current = true; setOn({ side, term }); setMiss(null) }
      const at = box.current.getBoundingClientRect(); setPull({ from: id(side, term), to: [e.clientX - at.left, e.clientY - at.top], over: target(e) })
    }
    const end = e => { stop.current(); if (!going) return; const t = target(e); setOn(null); if (t) join({ side, term }, t); setTimeout(() => { dragged.current = false }) }
    const quit = () => { stop.current(); if (going) setOn(null) }
    const key = e => e.key === 'Escape' && quit()
    stop.current = () => { setPull(null); removeEventListener('pointermove', go); removeEventListener('pointerup', end); removeEventListener('pointercancel', quit); removeEventListener('keydown', key); stop.current = null }
    addEventListener('pointermove', go); addEventListener('pointerup', end); addEventListener('pointercancel', quit); addEventListener('keydown', key)
  }
  const wire = ([x, y], [u, v]) => { const c = (u - x) / 2; return `M${x} ${y}C${x + c} ${y} ${u - c} ${v} ${u} ${v}` }
  const card = (side, w, text) => {
    const is = z => z?.side === side && z.term === w.term, done = won.includes(w.term)
    return <button key={w.term} data-side={side} data-term={w.term} className={`opt ${side === 'word' ? 'word ' : ''}${done ? 'ok w' + words.findIndex(z => z.term === w.term) % 6 : is(miss) ? 'no' : is(on) || is(pull?.over) ? 'on' : ''}`} aria-pressed={is(on)} disabled={done} onPointerDown={e => grab(e, side, w.term)} onClick={() => choose(side, w.term)}><span>{text}</span></button>
  }
  const hint = over ? (misses ? `All matched, with ${misses} ${misses === 1 ? 'miss' : 'misses'}.` : 'All matched with no misses.')
    : miss ? `Not a match. Try another ${miss.side === 'word' ? 'word' : 'meaning'}.`
      : on ? (on.side === 'word' ? `Now choose the meaning of “${both({ term: on.term })}.”` : 'Now choose the word for that meaning.')
        : wires ? 'Drag a wire from a word to its meaning, or from a meaning to its word. Clicking one and then the other works too.' : 'Tap a word or a meaning, then tap its match.'
  return <><p role="status" className="hint">{hint}</p>
    <div className={'pairs' + (wires ? ' wired' : '')} ref={box}><div>{words.map(w => card('word', w, <Slash>{both(w)}</Slash>))}</div><div>{defs.map(d => card('def', d, d.def))}</div>
      {wires && <svg className="wires" aria-hidden="true">{words.map((w, i) => won.includes(w.term) && ends['word' + w.term] && <path key={w.term} className={'w' + i % 6} d={wire(ends['word' + w.term], ends['def' + w.term])} />)}{pull && ends[pull.from] && <><path className="pull" d={wire(ends[pull.from], pull.to)} /><circle className="pull" cx={pull.to[0]} cy={pull.to[1]} r="7" /></>}</svg>}</div>
    {over && <button className="btn" onClick={onDone}>New round</button>}</>
}
