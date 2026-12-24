import { useEffect, useMemo, useRef, useState } from 'react'
import { letters, plain } from '../../shared/vocab.js'
import { crosswords, word } from '../data.js'
import { local, useStore } from '../store.jsx'

const SAVED = 'biology-crosswords', NEW = { fill: {}, hints: 0, done: false }
const readAll = who => { const s = local.get(SAVED, null); return s?.who === who ? s.puzzles : {} }
const name = p => p.id.startsWith('finals') ? p.title : `Chapter ${p.id}: ${p.title}`
const sizes = w => `(${plain(w).split(/[ -]/).map(x => x.length).join(', ')})`

/** Every square with its letter, its number and the words that cross it. */
function build(p) {
  const cells = {}, entries = p.entries.map((e, i) => {
    const text = letters(word[e.k]), keys = [...text].map((_, j) => e.dir === 'down' ? `${e.x},${e.y + j}` : `${e.x + j},${e.y}`)
    keys.forEach((k, j) => { cells[k] ||= { k, x: +k.split(',')[0], y: +k.split(',')[1], c: text[j] }; cells[k][e.dir] = i })
    cells[keys[0]].n = e.n
    return { ...e, i, keys, w: word[e.k] }
  })
  return { cells, entries, list: Object.values(cells).sort((a, b) => a.y - b.y || a.x - b.x) }
}

export default function Crosswords() {
  const { state } = useStore(), saved = readAll(state.user?.uid || '')
  return <main className="w"><h1>Crosswords</h1><p className="lead">Solve them here by typing in the squares, or print them. Leave out spaces and hyphens.</p>
    <div className="rows">{crosswords.map(p => { const s = saved[p.id], started = s && Object.keys(s.fill).length > 0
      return <a key={p.id} href={'#crossword-' + p.id}><h2>{name(p)}</h2><p>{p.entries.length} words{p.id.startsWith('finals') && ' from the finals list'}{s?.done ? '. Finished' : started ? '. Started' : ''}</p></a> })}</div></main>
}

export function Crossword({ id }) {
  const p = crosswords.find(c => c.id === id)
  return p ? <Puzzle p={p} /> : <main className="w narrow"><h1>That crossword isn't here</h1><a className="btn" href="#crosswords">See all crosswords</a></main>
}

function Puzzle({ p }) {
  const { state } = useStore(), who = state.user?.uid || '', { cells, entries, list } = useMemo(() => build(p), [p])
  const [game, setGame] = useState(() => readAll(who)[p.id] || NEW), [at, setAt] = useState({ k: entries[0].keys[0], dir: entries[0].dir }), [wrong, setWrong] = useState([]), [bank, setBank] = useState(false), [note, setNote] = useState(''), [sure, setSure] = useState(false)
  const boxes = useRef({}), move = useRef(false), { fill, hints, done } = game
  useEffect(() => { local.set(SAVED, { who, puzzles: { ...readAll(who), [p.id]: game } }) }, [game, who, p.id])
  useEffect(() => { if (move.current) { move.current = false; boxes.current[at.k]?.focus({ preventScroll: true }) } }, [at])

  const entry = entries[cells[at.k][at.dir]], right = k => fill[k] === cells[k].c, solved = e => e.keys.every(right)
  const go = (k, dir = at.dir) => { move.current = true; setAt({ k, dir: cells[k][dir] === undefined ? dir === 'down' ? 'across' : 'down' : dir }) }
  const open = e => go(e.keys.find(k => !fill[k]) || e.keys[0], e.dir)
  const turn = () => go(at.k, at.dir === 'down' ? 'across' : 'down')
  const step = by => open(entries[(entry.i + by + entries.length) % entries.length])
  const change = (next, more = {}) => {
    const all = list.every(c => next[c.k] === c.c), full = list.every(c => next[c.k])
    setGame({ ...game, ...more, fill: next, done: all })
    setNote(all ? '' : full ? 'Every square is full, but something is wrong. Check your letters to find it.' : '')
  }
  const type = c => {
    if (done) return
    setWrong(wrong.filter(k => k !== at.k)); change({ ...fill, [at.k]: c })
    const i = entry.keys.indexOf(at.k)
    if (i < entry.keys.length - 1) go(entry.keys[i + 1])
  }
  const key = e => {
    const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], c = cells[at.k]
    if (arrow) { e.preventDefault(); const k = `${c.x + arrow[0]},${c.y + arrow[1]}`; if (cells[k]) go(k, arrow[0] ? 'across' : 'down') }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); turn() }
    else if (e.key === 'Backspace' && !done) {
      e.preventDefault()
      const i = entry.keys.indexOf(at.k), k = fill[at.k] || !i ? at.k : entry.keys[i - 1], { [k]: _, ...rest } = fill
      setWrong(wrong.filter(x => x !== k)); change(rest); go(k)
    }
  }
  const check = () => {
    const bad = list.filter(c => fill[c.k] && !right(c.k)).map(c => c.k), any = Object.keys(fill).length
    setWrong(bad); setNote(!any ? 'Fill in some letters first.' : bad.length ? `${bad.length} letter${bad.length === 1 ? ' is' : 's are'} wrong.` : 'No mistakes so far.')
  }
  const hint = () => {
    const k = !right(at.k) ? at.k : entry.keys.find(k => !right(k)) || list.find(c => !right(c.k))?.k
    if (!k) return
    setWrong(wrong.filter(x => x !== k)); change({ ...fill, [k]: cells[k].c }, { hints: hints + 1 }); go(k)
  }
  const restart = () => { setGame(NEW); setWrong([]); setNote(''); setSure(false) }
  const clues = dir => <section><h2>{dir === 'down' ? 'Down' : 'Across'}</h2><ol className="ord clues">{entries.filter(e => e.dir === dir).map(e => <li key={e.i} className={entry === e ? 'now' : ''}><button aria-current={entry === e ? 'true' : undefined} onClick={() => open(e)}><b>{e.n}</b><span>{e.w.def} {sizes(e.w)}{solved(e) && <em> Solved</em>}</span></button></li>)}</ol></section>

  return <main className="w cross"><p className="noprint"><a href="#crosswords">All crosswords</a></p><h1>{name(p)}</h1><p className="noprint">Pick a square or a clue, then type. Pick the same square again to switch between across and down.</p>
    {done && <div className="ch ok noprint" role="status"><b>You finished it{hints ? ` with ${hints} hint${hints === 1 ? '' : 's'}` : ' without any hints'}.</b></div>}
    <div className="board"><div>
      <div className="clue noprint"><button aria-label="Previous clue" onClick={() => step(-1)}>‹</button><p aria-live="polite"><b>{entry.n} {entry.dir}</b> {entry.w.def} {sizes(entry.w)}</p><button aria-label="Next clue" onClick={() => step(1)}>›</button></div>
      <div className="scroll"><div className="grid" role="group" aria-label="Crossword grid" style={{ '--cols': p.w, '--rows': p.h }}>{list.map(c => {
        const e = entries[c[at.k === c.k ? at.dir : c.across !== undefined ? 'across' : 'down']]
        return <label key={c.k} style={{ gridColumn: c.x + 1, gridRow: c.y + 1 }} className={(at.k === c.k ? 'here' : entry.keys.includes(c.k) ? 'in' : '') + (wrong.includes(c.k) ? ' wrong' : '')}>{c.n && <i aria-hidden="true">{c.n}</i>}
          {/* onInput also hears a letter typed over the same letter, which onChange skips. */}
          <input ref={el => { boxes.current[c.k] = el }} value={fill[c.k] || ''} readOnly={done} tabIndex={at.k === c.k ? 0 : -1} autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck="false" inputMode="text"
            aria-label={`${e.n} ${e.dir}, letter ${e.keys.indexOf(c.k) + 1} of ${e.keys.length}`} aria-invalid={wrong.includes(c.k) || undefined}
            onFocus={ev => ev.target.select()} onClick={() => at.k === c.k ? turn() : go(c.k)} onKeyDown={key} onChange={() => {}} onInput={ev => { const l = (ev.nativeEvent.data || ev.target.value).replace(/[^a-z]/gi, '').slice(-1).toUpperCase(); if (l) type(l) }} /></label> })}</div></div>
      <p className="finding noprint" role="status">{note}</p>
      <div className="btns noprint">{!done && <><button className="btn" onClick={check}>Check letters</button><button className="btn alt" onClick={hint}>Give me a letter</button></>}<button className="btn alt" aria-pressed={bank} onClick={() => setBank(!bank)}>{bank ? 'Hide word bank' : 'Show word bank'}</button><button className="btn alt" onClick={() => print()}>Print</button>{Object.keys(fill).length > 0 && <button className="btn alt" onClick={() => setSure(true)}>Start over</button>}</div>
      {sure && <div className="notice noprint"><p>Erase every letter in this crossword?</p><div className="btns"><button className="btn danger" onClick={restart}>Erase it</button><button className="btn alt" onClick={() => setSure(false)}>Keep it</button></div></div>}
      {bank && <section className="bank"><h2>Word bank</h2><p>{[...entries].sort((a, b) => plain(a.w).localeCompare(plain(b.w))).map(e => <span key={e.i} className={solved(e) ? 'used' : ''}>{plain(e.w)}</span>)}</p></section>}</div>
      <div className="lists">{clues('across')}{clues('down')}</div></div></main>
}
