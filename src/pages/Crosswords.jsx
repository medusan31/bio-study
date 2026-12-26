import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as cw from '../../shared/crossword.js'
import { letters, plain } from '../../shared/vocab.js'
import { crosswords, word } from '../data.js'
import { local, useStore } from '../store.jsx'

// The timer stops by itself after this long without a key, tap, scroll or mouse move.
const AWAY = 3 * 60 * 1000
const SAVED = 'biology-crosswords', SIZE = 36
const readAll = who => { const s = local.get(SAVED, null); return s?.who === who ? s.puzzles : {} }
const name = p => p.id.startsWith('finals') ? p.title : `Chapter ${p.id}: ${p.title}`
const sizes = w => `(${plain(w).split(/[ -]/).map(x => x.length).join(', ')})`
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

export default function Crosswords() {
  const { state } = useStore(), saved = readAll(state.user?.uid || '')
  return <main className="w"><h1>Crosswords</h1><p className="lead">Solve them here or print them. Leave out spaces and hyphens.</p>
    <div className="rows">{crosswords.map(p => { const s = saved[p.id], started = s && Object.keys(s.fill).length > 0
      return <a key={p.id} href={'#crossword-' + p.id}><h2>{name(p)}</h2><p>{p.entries.length} words{p.id.startsWith('finals') && ' from the finals list'}{s?.done ? '. Finished' : started ? '. Started' : ''}</p></a> })}</div></main>
}

export function Crossword({ id }) {
  const p = crosswords.find(c => c.id === id)
  return p ? <Puzzle p={p} /> : <main className="w narrow"><h1>That crossword isn't here</h1><a className="btn" href="#crosswords">See all crosswords</a></main>
}

function useTouch() {
  const [touch, set] = useState(() => matchMedia('(pointer: coarse)').matches)
  useEffect(() => { const m = matchMedia('(pointer: coarse)'), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return touch
}

function Menu({ label, children }) {
  const [open, setOpen] = useState(false), box = useRef(), button = useRef()
  useEffect(() => {
    if (!open) return
    const away = e => !box.current.contains(e.target) && setOpen(false)
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])
  return <div className="menu" ref={box} onKeyDown={e => { if (e.key === 'Escape' && open) { setOpen(false); button.current.focus() } }}><button ref={button} aria-expanded={open} onClick={() => setOpen(!open)}>{label} <span aria-hidden="true">▾</span></button>
    {open && <div className="drop" onClick={e => e.target.closest('button') && setOpen(false)}>{children}</div>}</div>
}

function Popup({ title, children, close }) {
  const box = useRef()
  useEffect(() => { const d = box.current; d.showModal(); return () => d.close() }, [])
  return <dialog ref={box} className="popup" aria-label={title} onCancel={e => { e.preventDefault(); close() }}><h2>{title}</h2>{children}</dialog>
}

function Puzzle({ p }) {
  const { state } = useStore(), who = state.user?.uid || '', b = useMemo(() => cw.build(p, word), [p]), touch = useTouch()
  const [g, setGame] = useState(() => { const s = readAll(who)[p.id], g = { ...cw.start(b), ...s, skip: local.get('biology-skip', true) }; return b.cells[g.at.k] ? g : cw.start(b) })
  const [popup, setPopup] = useState(''), [paused, setPaused] = useState(false), [bank, setBank] = useState(false), [timer, setTimer] = useState(() => local.get('biology-timer', true))
  const board = useRef(), lists = useRef({}), latest = useRef(g), now = cw.entryAt(b, g), cross = b.entries[b.cells[g.at.k][g.at.dir === 'down' ? 'across' : 'down']]
  const all = b.list.map(c => c.k), last = useRef({ at: Date.now(), time: g.time }), sit = () => board.current?.focus({ preventScroll: true })

  useEffect(() => { local.set(SAVED, { who, puzzles: { ...readAll(who), [p.id]: g } }) }, [g, who, p.id])
  // Wait for the page to take focus first, then move it to the grid.
  useEffect(() => { const t = setTimeout(sit); return () => clearTimeout(t) }, [])
  useEffect(() => {
    if (g.done || paused) return
    const move = () => { if (Date.now() - last.current.at < AWAY) last.current = { at: Date.now(), time: latest.current.time } }, acts = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll']
    last.current = { at: Date.now(), time: latest.current.time }
    for (const e of acts) addEventListener(e, move, { capture: true, passive: true })
    const t = setInterval(() => {
      if (document.visibilityState !== 'visible') return
      // Take the time back to the last thing the student did, so being away doesn't count.
      if (Date.now() - last.current.at >= AWAY) { act(x => ({ ...x, time: last.current.time }), true); return setPaused('away') }
      act(x => x.done ? x : { ...x, time: x.time + 1 }, true)
    }, 1000)
    return () => { clearInterval(t); for (const e of acts) removeEventListener(e, move, { capture: true }) }
  }, [g.done, paused]) // eslint-disable-line
  // Keep the current clue in sight without moving the page.
  useEffect(() => {
    for (const e of [cross, now]) { const box = e && lists.current[e.dir], li = box?.querySelector(`[data-i="${e.i}"]`); if (li && box.scrollHeight > box.clientHeight) box.scrollTo({ top: li.offsetTop - box.offsetTop - 8 }) }
  }, [now.i, cross?.i]) // eslint-disable-line

  // On a phone, keep the current square between the top of the screen and the keys.
  useEffect(() => { if (touch) document.querySelector('.cross-top')?.scrollIntoView() }, [touch])
  useEffect(() => {
    const keys = touch && document.querySelector('.kb')
    if (!keys) return
    const sq = board.current.querySelector('.here').getBoundingClientRect(), low = keys.getBoundingClientRect().top - 30
    if (sq.bottom > low) scrollBy({ top: sq.bottom - low, behavior: 'smooth' })
    else if (sq.top < 12) scrollBy({ top: sq.top - 40, behavior: 'smooth' })
  }, [g.at, touch])

  const act = useCallback((fn, quiet) => {
    const before = latest.current, after = fn(before)
    latest.current = after; setGame(after)
    if (quiet) return
    if (after.done && !before.done) setPopup('done')
    else if (!after.done && after.fill !== before.fill && cw.isFull(b, after) && !cw.isFull(b, before)) setPopup('almost')
  }, [b])

  const key = e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const moves = {
      ArrowLeft: x => cw.arrow(b, x, -1, 0), ArrowRight: x => cw.arrow(b, x, 1, 0), ArrowUp: x => cw.arrow(b, x, 0, -1), ArrowDown: x => cw.arrow(b, x, 0, 1),
      Tab: x => cw.nextClue(b, x, e.shiftKey ? -1 : 1), Enter: x => cw.nextClue(b, x, e.shiftKey ? -1 : 1), ' ': x => cw.toggle(b, x),
      Backspace: x => cw.erase(b, x), Delete: x => cw.erase(b, x, false), Home: x => cw.edge(b, x, false), End: x => cw.edge(b, x, true),
    }
    const move = moves[e.key] || (/^[a-z]$/i.test(e.key) && (x => cw.type(b, x, e.key.toUpperCase())))
    if (e.key === 'Escape') { e.preventDefault(); document.querySelector('.tools-x button')?.focus() }
    else if (move) { e.preventDefault(); act(move) }
  }
  const help = (label, fn) => <button onClick={() => { act(fn); sit() }}>{label}</button>
  const go = i => { act(x => cw.openClue(b, x, i)); sit() }
  const typed = new Set(b.entries.map(e => e.keys.map(k => g.fill[k] || '_').join('')))
  const restart = () => { act(x => ({ ...cw.start(b), instant: x.instant, skip: x.skip })); last.current = { at: Date.now(), time: 0 }; setPopup(''); sit() }
  // With no letters there is nothing to lose, so it doesn't ask first.
  const askRestart = () => Object.values(g.fill).some(Boolean) ? setPopup('restart') : restart()
  const pause = on => { setPaused(on); if (!on) sit() }

  const clue = <div className="clue noprint"><button aria-label="Previous clue" onClick={() => { act(x => cw.nextClue(b, x, -1)); sit() }}>‹</button>
    <button className="say" aria-label="Switch between across and down" onClick={() => { act(x => cw.toggle(b, x)); sit() }}><b>{now.n}{now.dir === 'down' ? 'D' : 'A'}</b><span>{now.w.def} {sizes(now.w)}</span></button>
    <button aria-label="Next clue" onClick={() => { act(x => cw.nextClue(b, x, 1)); sit() }}>›</button></div>
  const clues = dir => <section><h2>{dir === 'down' ? 'Down' : 'Across'}</h2><ol className="ord clues" ref={el => { lists.current[dir] = el }}>{b.entries.filter(e => e.dir === dir).map(e =>
    <li key={e.i} data-i={e.i} className={(now === e ? 'now' : cross === e ? 'also' : '') + (e.keys.every(k => g.fill[k]) ? ' full' : '')}><button aria-current={now === e ? 'true' : undefined} onClick={() => go(e.i)}><b>{e.n}</b><span>{e.w.def} {sizes(e.w)}</span></button></li>)}</ol></section>
  const mark = { right: ', checked and right', wrong: ', wrong', shown: ', revealed' }

  return <main className={'w cross' + (touch ? ' touch' : '')}><div className="cross-top"><a className="noprint" href="#crosswords">All crosswords</a><h1>{name(p)}</h1></div>
    <div className="tools-x noprint">{timer && <button className="time" disabled={g.done} aria-label={`Pause. Time ${clock(g.time)}`} onClick={() => pause(true)}>{clock(g.time)}{!g.done && <i aria-hidden="true" />}</button>}
      <Menu label="Help"><h3>Check</h3>{help('Square', x => cw.check(b, x, [x.at.k]))}{help('Word', x => cw.check(b, x, cw.entryAt(b, x).keys))}{help('Puzzle', x => cw.check(b, x, all))}
        <h3>Reveal</h3>{help('Square', x => cw.reveal(b, x, [x.at.k]))}{help('Word', x => cw.reveal(b, x, cw.entryAt(b, x).keys))}{help('Puzzle', x => cw.reveal(b, x, all))}
        <h3>Clear</h3>{help('Word', x => x.done ? x : cw.clear(x, cw.entryAt(b, x).keys))}<button onClick={askRestart}>Puzzle and timer</button></Menu>
      <button aria-pressed={g.pencilOn} className={g.pencilOn ? 'on' : ''} onClick={() => { act(x => ({ ...x, pencilOn: !x.pencilOn })); sit() }}>Pencil</button>
      <Menu label="More"><button onClick={() => setBank(!bank)}>{bank ? 'Hide word bank' : 'Show word bank'}</button><button onClick={() => setTimeout(() => print())}>Print</button><button onClick={() => { setTimer(!timer); local.set('biology-timer', !timer) }}>{timer ? 'Hide timer' : 'Show timer'}</button><button aria-pressed={g.skip} onClick={() => { local.set('biology-skip', !g.skip); act(x => ({ ...x, skip: !x.skip })); sit() }}>Skip filled squares: {g.skip ? 'on' : 'off'}</button></Menu>
      <button onClick={askRestart}>Restart</button>
      <label className="switch-x"><input type="checkbox" role="switch" checked={g.instant} onChange={e => { const on = e.target.checked; act(x => cw.setInstant(b, x, on)); sit() }} />Instant check</label></div>
    <div className="board" style={{ '--ratio': p.w / p.h, '--rows': p.h, '--cols': p.w }}><div className="play">{!touch && clue}
      <div className={'grid' + (paused ? ' hush' : '')} ref={board} tabIndex="0" role="application" aria-label="Crossword grid" aria-describedby="square" onKeyDown={key}>
        <svg viewBox={`-1.5 -1.5 ${p.w * SIZE + 3} ${p.h * SIZE + 3}`} aria-hidden="true" onClick={e => { const k = e.target.closest('[data-k]')?.dataset.k; if (k) act(x => cw.pick(b, x, k)); sit() }}>
          {b.list.map(c => { const x = c.x * SIZE, y = c.y * SIZE, m = g.marks[c.k]
            return <g key={c.k} data-k={c.k} data-l={g.fill[c.k] || ''} className={`sq${g.at.k === c.k ? ' here' : now.keys.includes(c.k) ? ' in' : ''}${m ? ' ' + m : ''}${g.pencil[c.k] ? ' pencil' : ''}`}><rect x={x} y={y} width={SIZE} height={SIZE} />
              {m === 'shown' && <path className="corner" d={`M${x + SIZE} ${y}v11l-11 -11z`} />}{c.n && <text className="num-x" x={x + 2.5} y={y + 10.5}>{c.n}</text>}
              <text className="let" x={x + SIZE / 2} y={y + 30.5}>{g.fill[c.k]}</text>{m === 'wrong' && <path className="slash" d={`M${x + 1} ${y + SIZE - 1}L${x + SIZE - 1} ${y + 1}`} />}</g> })}</svg></div>
      <p id="square" className="sr" aria-live="polite">{`${now.n} ${now.dir}, letter ${now.keys.indexOf(g.at.k) + 1} of ${now.keys.length}, ${g.fill[g.at.k] || 'blank'}${mark[g.marks[g.at.k]] || ''}. ${now.w.def}`}</p>
      {!touch && <p className="hint noprint">Tab goes to the next clue. Space or an arrow key changes direction. Esc leaves the grid.</p>}
      {bank && <section className="bank"><h2>Word bank</h2><p>{[...b.entries].sort((x, y) => plain(x.w).localeCompare(plain(y.w))).map(e => <span key={e.i} className={typed.has(letters(e.w)) ? 'used' : ''}>{plain(e.w)}</span>)}</p></section>}</div>
      <div className="lists">{clues('across')}{clues('down')}</div></div>
    {touch && <div className="kb noprint">{clue}{!g.done && ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].map((r, i) => <div className="kb-row" key={r}>{[...r].map(c => <button key={c} onClick={() => act(x => cw.type(b, x, c))}>{c}</button>)}{i === 2 && <button className="big" aria-label="Delete" onClick={() => act(x => cw.erase(b, x))}>⌫</button>}</div>)}</div>}
    {popup === 'done' && <Popup title={Object.values(g.marks).includes('shown') ? 'Puzzle finished' : 'You solved it!'} close={() => setPopup('')}><p>{timer ? `Your time was ${clock(g.time)}` : 'Every square is right'}{g.helped ? '.' : ', with no checks or reveals.'}</p><div className="btns"><button className="btn" onClick={() => setPopup('')}>See the puzzle</button><a className="btn alt" href="#crosswords">More crosswords</a></div></Popup>}
    {popup === 'almost' && <Popup title="Almost there" close={() => { setPopup(''); sit() }}><p>The puzzle is full, but at least one square is wrong.</p><div className="btns"><button className="btn" onClick={() => { setPopup(''); sit() }}>Keep trying</button></div></Popup>}
    {popup === 'restart' && <Popup title="Restart this crossword?" close={() => setPopup('')}><p>This erases every letter and restarts the timer.</p><div className="btns"><button className="btn danger" onClick={restart}>Restart</button><button className="btn alt" onClick={() => setPopup('')}>Keep it</button></div></Popup>}
    {paused && <Popup title={paused === 'away' ? 'Still there?' : 'Paused'} close={() => pause(false)}><p>{paused === 'away' && 'The timer stopped because nothing happened for a while. '}Your time so far is {clock(g.time)}.</p><div className="btns"><button className="btn" onClick={() => pause(false)}>Continue</button>{paused === 'away' && <button className="btn alt" onClick={() => { setPaused(false); askRestart() }}>Restart</button>}</div></Popup>}</main>
}
