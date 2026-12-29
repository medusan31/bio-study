import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as cw from '../../shared/crossword.js'
import { canCross, make } from '../../shared/layout.js'
import { letters, plain } from '../../shared/vocab.js'
import { chapters, crosswords, isExtra, pickWords, word, words } from '../data.js'
import { local, useStore } from '../store.jsx'
import { ExtraToggle, readExtra, useExtra } from '../parts/Extra.jsx'
import { PoolSlider } from './Quiz.jsx'

// The timer stops by itself after this long without a key, tap, scroll or mouse move.
const AWAY = 3 * 60 * 1000
const SAVED = 'biology-crosswords', SIZE = 36
// `puzzles` holds the student's letters, and `made` holds the puzzles that were made for them.
const readSaved = who => { const s = local.get(SAVED, null); return s?.who === who ? { made: {}, ...s } : { who, puzzles: {}, made: {} } }
const readAll = who => readSaved(who).puzzles
const readMade = (who, id) => { const p = readSaved(who).made[id]; return p?.entries.length && p.entries.every(e => word[e.k]) ? p : null }
/** Save a new puzzle in place of the last one, with no letters filled in. */
const saveMade = (who, p) => {
  // Fewer than three words isn't a puzzle, so keep the student's last one.
  if (p.entries.length < 3) return null
  const s = readSaved(who), { [p.id]: _, ...puzzles } = s.puzzles; local.set(SAVED, { ...s, puzzles, made: { ...s.made, [p.id]: p } }); return p
}
const name = p => MADE[p.id] || `Chapter ${p.id}: ${p.title}`
const hasLetters = g => Object.values(g?.fill || {}).some(Boolean)

const MADE = { finals: 'Finals study', custom: 'Custom crossword' }
const usable = words.filter(canCross)
/** The words a new puzzle can use. Extra words are left out unless the student wants them. */
const allowed = extra => pickWords(usable, extra)
const amount = (list, ch) => list.filter(w => w.ch === ch).length
// The same number of words from each chapter, so no chapter takes over.
const makeFinals = who => { const list = allowed(readExtra()), chs = [...new Set(list.map(w => w.ch))], n = Math.min(...chs.map(ch => amount(list, ch))); return saveMade(who, { id: 'finals', want: 14, ...make(list, Object.fromEntries(chs.map(ch => [ch, n])), 14, { old: readMade(who, 'finals')?.entries.map(e => e.k) }) }) }
/** Forget a Finals study puzzle that has no letters yet, so the next one follows a changed setting. */
const dropUnstarted = who => { const s = readSaved(who); if (s.made.finals && !hasLetters(s.puzzles.finals)) { const { finals: _, ...made } = s.made; local.set(SAVED, { ...s, made }) } }

// The custom crossword's word pool.
const POOL = { 1: 4, 2: 14, 3: 12, 4: 12, 5: 8, 6: 12, 7: 10 }, PARTS = chapters.map(c => [c.id, `${c.id}. ${c.title}`])
const limits = extra => Object.fromEntries(PARTS.map(([id]) => [id, amount(allowed(extra), id)])), LIMITS = limits(true), within = (pool, extra) => { const max = limits(extra); return Object.fromEntries(PARTS.map(([id]) => [id, Math.min(pool[id], max[id])])) }, COUNTS = [8, 12, 16, 20], LEAST = 5
const readSetup = () => { const s = local.get('biology-crossword-pool', null); return s && PARTS.every(([k]) => Number.isInteger(s.pool?.[k]) && s.pool[k] >= 0 && s.pool[k] <= LIMITS[k]) && COUNTS.includes(s.want) ? s : { pool: POOL, want: 12, bank: false } }
const makeCustom = (who, { pool, want, bank }) => saveMade(who, { id: 'custom', want, bank, ...make(allowed(readExtra()), within(pool, readExtra()), want, { old: readMade(who, 'custom')?.entries.map(e => e.k) }) })
const sizes = w => `(${plain(w).split(/[ -]/).map(x => x.length).join(', ')})`
/** The chapter a word is from. A puzzle with only one chapter doesn't need it. */
const Tag = ({ w, b }) => b.entries.some(e => e.w.ch !== w.ch) && <small className="from">(Ch. {w.ch})</small>
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

export default function Crosswords() {
  const { state } = useStore(), who = state.user?.uid || '', saved = readAll(who), [extra, setExtra] = useExtra()
  return <main className="w"><h1>Crosswords</h1><p className="lead">Solve them here or print them. Leave out spaces and hyphens.</p>
    <ExtraToggle words={usable} on={extra} onChange={v => { setExtra(v); dropUnstarted(who) }} note="Works for new Finals study and custom puzzles." />
    <div className="rows">{[['finals', '14 words from Chapters 1 to 7, new each time'], ['custom', 'Choose the chapters and the size']].map(([id, text]) => <a key={id} href={'#crossword-' + (id === 'custom' ? 'setup' : id)}><h2>{MADE[id]}</h2><p>{text}{saved[id]?.done ? '. Finished' : hasLetters(saved[id]) ? '. Started' : ''}</p></a>)}
      {crosswords.map(p => { const s = saved[p.id], started = hasLetters(s), extras = p.entries.filter(e => isExtra(word[e.k])).length
      return <a key={p.id} href={'#crossword-' + p.id}><h2>{name(p)}</h2><p>{p.entries.length} words{extras > 0 && ` (${extras} extra)`}{s?.done ? '. Finished' : started ? '. Started' : ''}</p></a> })}</div></main>
}

export function Crossword({ id }) {
  const { state } = useStore(), who = state.user?.uid || '', kind = id.startsWith('finals') ? 'finals' : id
  const [made, setMade] = useState(() => MADE[kind] ? readMade(who, kind) || (kind === 'finals' ? makeFinals(who) : null) : null), [turn, setTurn] = useState(0)
  if (kind === 'setup' || (kind === 'custom' && !made)) return <Setup who={who} ready={p => { if (kind === 'custom') setMade(p); else location.hash = 'crossword-custom' }} />
  if (made) return <Puzzle key={turn} p={made} fresh={() => { const p = kind === 'finals' ? makeFinals(who) : makeCustom(who, readSetup()); if (!p) { location.hash = 'crossword-setup'; return } setMade(p); setTurn(turn + 1) }} />
  const p = crosswords.find(c => c.id === id)
  return p ? <Puzzle p={p} /> : <main className="w narrow"><h1>That crossword isn't here</h1><a className="btn" href="#crosswords">See all crosswords</a></main>
}

function Setup({ who, ready }) {
  const [setup, setAll] = useState(readSetup), [extra, setExtra] = useExtra(), { want, bank } = setup, pool = within(setup.pool, extra), most = limits(extra), usual = within(POOL, extra), old = readSaved(who).puzzles.custom, total = PARTS.reduce((n, [k]) => n + pool[k], 0), [short, setShort] = useState(false)
  const set = x => { const next = { ...setup, ...x }; setAll(next); local.set('biology-crossword-pool', next); setShort(false) }, same = p => PARTS.every(([k]) => p[k] === pool[k])
  const go = () => { const p = makeCustom(who, setup); if (!p) return setShort(true); ready(p) }
  return <main className="w narrow"><h1>Custom crossword</h1><p className="lead">Choose which chapters the words come from. Each puzzle is new.</p>
    {readMade(who, 'custom') && hasLetters(old) && !old.done && <div className="notice"><p>You have a custom crossword in progress. Making a new one replaces it.</p><a className="btn" href="#crossword-custom">Continue it</a></div>}
    <fieldset><legend>Word pool: {total}</legend><p className="hint">Each slider sets how many random words from that chapter go into the pool. <span className="usual-mark" /> marks the default.</p>
      {PARTS.map(([k, t]) => <PoolSlider key={k} name={t} usual={usual[k]} max={most[k]} value={pool[k]} onChange={v => set({ pool: { ...pool, [k]: v } })} />)}
      <div className="btns"><button className="btn alt" disabled={same(usual)} onClick={() => set({ pool: POOL })}>Reset to defaults</button><button className="btn alt" disabled={same(most)} onClick={() => set({ pool: most })}>Add everything</button></div>
      <ExtraToggle words={usable} on={extra} onChange={v => { setExtra(v); dropUnstarted(who); setShort(false) }} /></fieldset>
    <fieldset><legend>How many words in the puzzle?</legend><div className="bins big">{COUNTS.map(n => <button key={n} aria-pressed={want === n} className={want === n ? 'on' : ''} onClick={() => set({ want: n })}>{n}</button>)}</div><p className="hint">The puzzle takes words from the pool, and each chapter keeps its share. {total < want ? `Your pool has ${total}, so the puzzle can't have more than that.` : 'Now and then a word won\'t fit, so you may get one or two fewer.'}</p></fieldset>
    <label className="ck"><input type="checkbox" checked={bank} onChange={e => set({ bank: e.target.checked })} /><span>Show a word bank under the puzzle</span></label>
    {short && <p className="error" role="alert">Those words don't cross each other. Add a few more and try again.</p>}
    <button className="btn go" disabled={total < LEAST} onClick={go}>{total < LEAST ? `Add at least ${LEAST} words` : 'Make my crossword'}</button></main>
}

function useTouch() {
  const [touch, set] = useState(() => matchMedia('(pointer: coarse)').matches)
  useEffect(() => { const m = matchMedia('(pointer: coarse)'), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return touch
}

function Menu({ label, children }) {
  const [open, setOpen] = useState(false), box = useRef(), button = useRef(), list = useRef()
  useEffect(() => {
    if (!open) return
    list.current.style.maxHeight = Math.max(150, innerHeight - list.current.getBoundingClientRect().top - 8) + 'px'
    const away = e => !box.current.contains(e.target) && setOpen(false)
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])
  return <div className="menu" ref={box} onKeyDown={e => { if (e.key === 'Escape' && open) { setOpen(false); button.current.focus() } }}><button ref={button} aria-expanded={open} onClick={() => setOpen(!open)}>{label} <span aria-hidden="true">▾</span></button>
    {open && <div className="drop" ref={list} onClick={e => e.target.closest('button') && setOpen(false)}>{children}</div>}</div>
}

function Popup({ title, children, close }) {
  const box = useRef()
  useEffect(() => { const d = box.current; d.showModal(); return () => d.close() }, [])
  return <dialog ref={box} className="popup" aria-label={title} onCancel={e => { e.preventDefault(); close() }}><h2>{title}</h2>{children}</dialog>
}

/** The current clue. Long ones get smaller letters, so the letter count and chapter at the end always show. */
function Clue({ children, id }) {
  const span = useRef()
  useLayoutEffect(() => {
    const fit = () => { const el = span.current; let size = 16; do el.style.fontSize = size + 'px'; while (el.scrollHeight > el.parentElement.clientHeight - 4 && (size -= .5) >= 11) }
    fit(); const ro = new ResizeObserver(fit); ro.observe(span.current.parentElement); return () => ro.disconnect()
  }, [id])
  return <span ref={span}>{children}</span>
}

function Puzzle({ p, fresh }) {
  const { state } = useStore(), who = state.user?.uid || '', b = useMemo(() => cw.build(p, word), [p]), touch = useTouch()
  const [g, setGame] = useState(() => ({ ...cw.resume(b, readAll(who)[p.id]), skip: local.get('biology-skip', true) }))
  const [popup, setPopup] = useState(''), [paused, setPaused] = useState(false), [bank, setBank] = useState(!!p.bank), [timer, setTimer] = useState(() => local.get('biology-timer', true))
  const board = useRef(), lists = useRef({}), latest = useRef(g), now = cw.entryAt(b, g), cross = b.entries[b.cells[g.at.k][g.at.dir === 'down' ? 'across' : 'down']]
  const all = b.list.map(c => c.k), last = useRef({ at: Date.now(), time: g.time }), sit = () => board.current?.focus({ preventScroll: true })

  useEffect(() => { const s = readSaved(who); local.set(SAVED, { ...s, puzzles: { ...s.puzzles, [p.id]: g } }) }, [g, who, p.id])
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
  // Typing goes to the highlighted word wherever the student last clicked. Tab, Enter and Space keep working on buttons.
  const anywhere = e => {
    const el = e.target
    if (e.defaultPrevented || board.current.contains(el) || document.querySelector('dialog[open], .menu [aria-expanded=true]') || (el.matches?.('input:not([type=checkbox]), textarea, select') || el.isContentEditable)) return
    if (e.ctrlKey || e.metaKey || e.altKey || !/^([a-z]|Arrow(Left|Right|Up|Down)|Backspace|Delete)$/i.test(e.key)) return
    key(e); sit()
    const r = board.current.querySelector('.here').getBoundingClientRect()
    if (r.top < 0 || r.bottom > innerHeight) board.current.querySelector('.here').scrollIntoView({ block: 'center' })
  }
  const listen = useRef(anywhere)
  useEffect(() => { listen.current = anywhere })
  useEffect(() => { const f = e => listen.current(e); addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [])
  const help = (label, fn) => <button onClick={() => { act(fn); sit() }}>{label}</button>
  const go = i => { act(x => cw.openClue(b, x, i)); sit() }
  const typed = new Set(b.entries.map(e => e.keys.map(k => g.fill[k] || '_').join('')))
  const restart = () => { act(x => ({ ...cw.start(b), instant: x.instant, skip: x.skip })); last.current = { at: Date.now(), time: 0 }; setPopup(''); sit() }
  // With no letters there is nothing to lose, so it doesn't ask first.
  const askRestart = () => hasLetters(g) ? setPopup('restart') : restart(), askFresh = () => hasLetters(g) && !g.done ? setPopup('fresh') : fresh()
  const pause = on => { setPaused(on); if (!on) sit() }

  const clue = <div className="clue noprint"><button aria-label="Previous clue" onClick={() => { act(x => cw.nextClue(b, x, -1)); sit() }}>‹</button>
    <button className="say" aria-label="Switch between across and down" onClick={() => { act(x => cw.toggle(b, x)); sit() }}><b>{now.n}{now.dir === 'down' ? 'D' : 'A'}</b><Clue id={now.i}>{now.w.def} {sizes(now.w)} <Tag w={now.w} b={b} /></Clue></button>
    <button aria-label="Next clue" onClick={() => { act(x => cw.nextClue(b, x, 1)); sit() }}>›</button></div>
  const clues = dir => <section><h2>{dir === 'down' ? 'Down' : 'Across'}</h2><ol className="ord clues" ref={el => { lists.current[dir] = el }}>{b.entries.filter(e => e.dir === dir).map(e =>
    <li key={e.i} data-i={e.i} className={(now === e ? 'now' : cross === e ? 'also' : '') + (e.keys.every(k => g.fill[k]) ? ' full' : '')}><button aria-current={now === e ? 'true' : undefined} onClick={() => go(e.i)}><b>{e.n}</b><span>{e.w.def} {sizes(e.w)} <Tag w={e.w} b={b} /></span></button></li>)}</ol></section>
  const mark = { right: ', checked and right', wrong: ', wrong', shown: ', revealed' }

  return <main className={'w cross' + (touch ? ' touch' : '')}><div className="cross-top"><a className="noprint" href="#crosswords">All crosswords</a>{fresh && <button className="link noprint" onClick={askFresh}>New puzzle</button>}{p.id === 'custom' && <a className="noprint" href="#crossword-setup">Change the words</a>}<h1>{name(p)}</h1></div>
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
      {p.want > p.entries.length && <p className="hint noprint">This puzzle has {p.entries.length} words instead of {p.want}, because no more would fit together.</p>}
      {bank && <section className="bank"><h2>Word bank</h2><p>{[...b.entries].sort((x, y) => plain(x.w).localeCompare(plain(y.w))).map(e => <span key={e.i} className={typed.has(letters(e.w)) ? 'used' : ''}>{plain(e.w)}</span>)}</p></section>}</div>
      <div className="lists">{clues('across')}{clues('down')}</div></div>
    {touch && <div className="kb noprint">{clue}{!g.done && ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].map((r, i) => <div className="kb-row" key={r}>{[...r].map(c => <button key={c} onClick={() => act(x => cw.type(b, x, c))}>{c}</button>)}{i === 2 && <button className="big" aria-label="Delete" onClick={() => act(x => cw.erase(b, x))}>⌫</button>}</div>)}</div>}
    {popup === 'done' && <Popup title={Object.values(g.marks).includes('shown') ? 'Puzzle finished' : 'You solved it!'} close={() => setPopup('')}><p>{timer ? `Your time was ${clock(g.time)}` : 'Every square is right'}{g.helped ? '.' : ', with no checks or reveals.'}</p><div className="btns">{fresh && <button className="btn" onClick={fresh}>New puzzle</button>}<button className={fresh ? 'btn alt' : 'btn'} onClick={() => setPopup('')}>See the puzzle</button><a className="btn alt" href="#crosswords">More crosswords</a></div></Popup>}
    {popup === 'almost' && <Popup title="Almost there" close={() => { setPopup(''); sit() }}><p>The puzzle is full, but at least one square is wrong.</p><div className="btns"><button className="btn" onClick={() => { setPopup(''); sit() }}>Keep trying</button></div></Popup>}
    {popup === 'fresh' && <Popup title="Make a new puzzle?" close={() => setPopup('')}><p>It replaces this one, and your letters will be erased.</p><div className="btns"><button className="btn danger" onClick={fresh}>New puzzle</button><button className="btn alt" onClick={() => setPopup('')}>Keep this one</button></div></Popup>}
    {popup === 'restart' && <Popup title="Restart this crossword?" close={() => setPopup('')}><p>This erases every letter and restarts the timer.</p><div className="btns"><button className="btn danger" onClick={restart}>Restart</button><button className="btn alt" onClick={() => setPopup('')}>Keep it</button></div></Popup>}
    {paused && <Popup title={paused === 'away' ? 'Still there?' : 'Paused'} close={() => pause(false)}><p>{paused === 'away' && 'The timer stopped because nothing happened for a while. '}Your time so far is {clock(g.time)}.</p><div className="btns"><button className="btn" onClick={() => pause(false)}>Continue</button>{paused === 'away' && <button className="btn alt" onClick={() => { setPaused(false); askRestart() }}>Restart</button>}</div></Popup>}</main>
}
