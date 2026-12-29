import { useEffect, useMemo, useRef, useState } from 'react'
import { WATER, climbList, isLetter, points, speedDeck, tend, tiles, times } from '../../shared/games.js'
import { grade } from '../../shared/grade.js'
import { makeItem, shuffle } from '../../shared/quiz.js'
import { both, noTwins } from '../../shared/vocab.js'
import { askable, chapters, pickWords, question, terms, word, words } from '../data.js'
import { MatchRound } from '../parts/Activity.jsx'
import { ExtraToggle, useExtra } from '../parts/Extra.jsx'
import { Burst, Sound, play } from '../parts/Fun.jsx'
import { Ask, Explained } from '../parts/Question.jsx'
import { Slash } from '../parts/Text.jsx'
import { GAMES, local, useStore } from '../store.jsx'

export const LIST = [
  ['game-speed', 'Speed round', 'Does the meaning fit the word? Build a streak for double and triple points before time runs out.'],
  ['game-climb', 'Food chain climb', 'Answer questions to climb from the grass to the hawk. Three right in a row wins back a life.'],
  ['game-plant', 'Save the plant', 'Guess letters to grow six flowers. Right letters make a plant taller, and wrong ones dry it out.'],
  ['game-match', 'Matching', 'Connect words to their meanings, and see how long you can go without a miss.'],
]

const read = () => local.get(GAMES, {}) || {}
/** The best score so far in one game, and a way to offer a new one. It tells the game whether that was a record. */
const best = (game, score) => { const s = read(), old = s.best?.[game] || 0, is = score > old; if (is) local.set(GAMES, { ...s, best: { ...s.best, [game]: score } }); return is }

// These two are scored in a new way, so their old records are left alone.
const KEY = { 'game-speed': 'speed-points', 'game-plant': 'garden' }

export function Games() {
  const top = read().best || {}, say = { 'game-speed': n => `Best: ${n} points`, 'game-climb': n => n > 7 ? `Best: reached the hawk` : `Best: ${n} of 8 steps`, 'game-plant': n => `Best garden: ${n} of ${PLOTS} flowers`, 'game-match': n => `Best: ${n} in a row` }
  return <main className="w"><h1>Games</h1><p className="lead">Short games that use the same vocab and questions as the rest of the site.</p>
    <div className="rows games">{LIST.map(([h, t, d]) => <a key={h} href={'#' + h}><h2>{t}</h2><p>{d}</p>{top[KEY[h] || h] > 0 && <p><b>{say[h](top[KEY[h] || h])}</b></p>}</a>)}</div></main>
}

/** Chapters to play with. The choice is shared by every game. */
function useChapters() {
  const [chs, set] = useState(() => { const s = read().chs; return Array.isArray(s) && s.length ? s.filter(c => chapters.some(x => x.id === c)) : chapters.map(c => c.id) })
  return [chs, v => { set(v); local.set(GAMES, { ...read(), chs: v }) }]
}

function Setup({ title, how, vocab, start, go = 'Start', children }) {
  const [chs, setChs] = useChapters(), [extra, setExtra] = useExtra(), all = chapters.length === chs.length, mine = words.filter(w => chs.includes(w.ch)), pool = noTwins(pickWords(mine, extra))
  return <main className="w narrow"><h1>{title}</h1><p className="lead">{how}</p>
    <fieldset><legend>Chapters</legend><div className="bins big">{chapters.map(c => <button key={c.id} aria-pressed={chs.includes(c.id)} className={chs.includes(c.id) ? 'on' : ''} aria-label={`Chapter ${c.id}: ${c.title}`} title={c.title} onClick={() => setChs(chs.includes(c.id) ? chs.filter(x => x !== c.id) : [...chs, c.id].sort())}>{c.id}</button>)}</div>
      <button className="link" onClick={() => setChs(all ? [] : chapters.map(c => c.id))}>{all ? 'Clear all' : 'Choose all'}</button>{vocab && <ExtraToggle words={mine} on={extra} onChange={setExtra} />}</fieldset>
    {children}
    <button className="btn go" disabled={!chs.length} onClick={() => { start(vocab ? pool : askable.filter(q => chs.includes(String(q.ch)))); scrollTo(0, 0) }}>{chs.length ? go : 'Choose at least one chapter'}</button></main>
}

const Heart = ({ on }) => <svg className={on ? 'heart' : 'heart gone'} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C5 15.5 2 12 2 8a5.2 5.2 0 0 1 10-2 5.2 5.2 0 0 1 10 2c0 4-3 7.5-10 13z" /></svg>
const More = ({ again, setup }) => <div className="btns"><button autoFocus className="btn" onClick={again}>Play again</button><button className="btn alt" onClick={setup}>Change chapters</button><a className="btn alt" href="#games">All games</a></div>

const SECONDS = 60, UNTIMED = 20
export function Speed() {
  const [pool, setPool] = useState(null), [timed, setTimed] = useState(true), [n, setN] = useState(0)
  if (!pool) return <Setup vocab title="Speed round" how="You see a word and a meaning. Decide if they go together." start={setPool}>
    <fieldset><legend>Timer</legend><div className="bins big">{[[true, '60 seconds'], [false, `No timer, ${UNTIMED} cards`]].map(([k, t]) => <button key={t} aria-pressed={timed === k} className={timed === k ? 'on' : ''} onClick={() => setTimed(k)}>{t}</button>)}</div></fieldset></Setup>
  return <SpeedRun key={n} pool={pool} timed={timed} again={() => setN(n + 1)} setup={() => setPool(null)} />
}

function SpeedRun({ pool, timed, again, setup }) {
  // A small pool runs out in a minute, so it is dealt again.
  const [deck, setDeck] = useState(() => speedDeck(pool, words)), [at, setAt] = useState(0), [log, setLog] = useState([]), [left, setLeft] = useState(SECONDS), [record, setRecord] = useState(false), [streak, setStreak] = useState([0, 0]), total = points(log)
  const over = timed ? left <= 0 : log.length >= Math.min(UNTIMED, pool.length), card = deck[at], right = log.filter(x => x.ok).length, live = useRef()
  useEffect(() => { if (!timed) return; const t = setInterval(() => { if (!document.hidden) setLeft(l => Math.max(0, l - 1)) }, 1000); return () => clearInterval(t) }, [timed])
  useEffect(() => { if (over && right) { play('win'); setRecord(best(KEY['game-speed'], total)) } }, [over]) // eslint-disable-line
  const say = yes => {
    if (over) return
    const ok = yes === (card.k === card.d); setLog([...log, { ...card, ok, yes }]); play(ok ? 'good' : 'bad'); setStreak(([s, b]) => ok ? [s + 1, Math.max(b, s + 1)] : [0, b])
    if (at + 1 < deck.length) setAt(at + 1); else { setDeck(speedDeck(pool, words)); setAt(0) }
  }
  live.current = say
  useEffect(() => { const key = e => { if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); live.current(e.key === 'ArrowRight') } }; addEventListener('keydown', key); return () => removeEventListener('keydown', key) }, [])
  if (over) {
    const missed = [...new Map(log.filter(x => !x.ok).map(x => [x.k, x])).values()]
    return <main className="w narrow"><h1>{timed ? 'Time\'s up!' : 'Finished!'}</h1><div className="score-card" role="status">{record && <Burst />}<b className="score-big">{total}</b><p>points{record && '. That\'s a new best!'}</p><p>{right} right out of {log.length}. Longest streak: {streak[1]}.</p></div><More again={again} setup={setup} />
      {missed.length > 0 && <section><h2 className="band">Words to look at again</h2><dl className="words">{missed.map(x => <div key={x.k}><dt><Slash>{both(word[x.k])}</Slash></dt><dd>{word[x.k].def}</dd></div>)}</dl></section>}</main>
  }
  const last = log.at(-1)
  return <main className="w narrow"><div className="bar"><span>{timed ? <span role="timer">{left} seconds left</span> : `Card ${log.length + 1} of ${Math.min(UNTIMED, pool.length)}`}{' '}<small className="count">{total} points</small></span><span><Sound /> <button className="link" onClick={setup}>Quit</button></span></div>
    <div className={'track' + (timed && left <= 10 ? ' low' : '')} aria-hidden="true"><i style={{ width: `${timed ? 100 * left / SECONDS : 100 * log.length / Math.min(UNTIMED, pool.length)}%` }} /></div>
    <div className={'streak x' + times(streak[0])} role="img" aria-label={`${streak[0]} in a row, points times ${times(streak[0] + 1)}`}><span>{Array.from({ length: 10 }, (_, i) => <i key={i} className={i < streak[0] ? 'lit' : ''} />)}</span><b>{streak[0] < 4 ? '5 in a row for ×2' : streak[0] < 9 ? '×2 points' : '×3 points'}</b></div>
    <div className="pile">{last && <div key={'g' + log.length} className={`flew ${last.yes ? 'right' : 'left'} ${last.ok ? 'yes' : 'nope'}`} aria-hidden="true"><b>{last.ok ? `+${10 * times(streak[0])}` : 'Miss'}</b></div>}
      <div className={'speed' + (last ? last.ok ? ' yes' : ' nope' : '')} key={log.length}><h1><Slash>{both(word[card.k])}</Slash></h1><p>{word[card.d].def}</p></div></div>
    <div className="pick2"><button className="btn alt" onClick={() => say(false)}>Doesn't fit</button><button className="btn" onClick={() => say(true)}>Fits</button></div>
    <p className="said" role="status">{last && (last.ok ? <span className="good">Correct</span> : <><span className="bad">Not quite.</span> {last.k === last.d ? <>That meaning did fit <b>{both(word[last.k])}</b>.</> : <>That meaning goes with <b>{both(word[last.d])}</b>, not {both(word[last.k])}.</>}</>)}</p>
    <p className="hint keys-hint">On a keyboard, press ← for doesn't fit and → for fits.</p></main>
}

const CHAIN = [['Grass', '10,000 J'], ['Cricket', '1,000 J'], ['Frog', '100 J'], ['Snake', '10 J'], ['Hawk', '1 J']], STEPS = 8, LIVES = 3, BACK = 3
const FACES = [
  <path d="M8 44Q8 24 2 14M16 44Q15 20 13 6M24 44V10M32 44Q33 22 37 8M40 44q0-18 6-26" fill="none" stroke="#4fae66" strokeWidth="5" strokeLinecap="round" />,
  <><path d="M12 30L4 14l14 12M22 32l-6 12M30 32l4 12" fill="none" stroke="#7d6a2f" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /><ellipse cx="22" cy="27" rx="15" ry="7" fill="#b39a45" /><circle cx="37" cy="23" r="6.5" fill="#9b8438" /><path d="M39 17q2-9 8-11M36 17q-1-8 3-12" fill="none" stroke="#7d6a2f" strokeWidth="2" strokeLinecap="round" /><circle cx="39" cy="22" r="1.8" fill="#14211a" /></>,
  <><ellipse cx="24" cy="32" rx="18" ry="12" fill="#58b368" /><circle cx="14" cy="17" r="7" fill="#58b368" /><circle cx="34" cy="17" r="7" fill="#58b368" /><circle cx="14" cy="16" r="3" fill="#14211a" /><circle cx="34" cy="16" r="3" fill="#14211a" /><path d="M14 32q10 8 20 0" fill="none" stroke="#14211a" strokeWidth="2.5" strokeLinecap="round" /></>,
  <><path d="M6 40h26q9 0 9-7t-9-7H18q-8 0-8-7t8-7h12" fill="none" stroke="#d98a3d" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" /><circle cx="33" cy="12" r="6.5" fill="#d98a3d" /><circle cx="35" cy="10" r="1.8" fill="#14211a" /><path d="M39 13h6l3-2M45 13l3 2" fill="none" stroke="#e0567f" strokeWidth="1.8" strokeLinecap="round" /></>,
  <><path d="M24 20Q12 4 1 14q4 14 18 16l-3 12h16l-3-12Q43 28 47 14 36 4 24 20z" fill="#a8683d" /><circle cx="24" cy="16" r="7.5" fill="#d9b48c" /><path d="M21.5 17h5L24 23z" fill="#f0b93a" /><circle cx="21" cy="14" r="1.5" fill="#14211a" /><circle cx="27" cy="14" r="1.5" fill="#14211a" /></>,
]
export function Climb() {
  const [ids, setIds] = useState(null), [n, setN] = useState(0), [pool, setPool] = useState([])
  const deal = list => { setPool(list); setIds(climbList(list, STEPS + LIVES + 2)); setN(n + 1) }
  if (!ids) return <Setup title="Food chain climb" how={`Two right answers move you up one level. You start as grass, and ${STEPS} right answers make you a hawk. You have ${LIVES} lives, and ${BACK} right in a row wins one back. The questions get harder.`} start={deal} go="Start climbing"><p className="hint">Take your time, because there's no timer. Your answers count toward your topics on the Progress page.</p></Setup>
  return <ClimbRun key={n} ids={ids} again={() => deal(pool)} setup={() => setIds(null)} />
}

function ClimbRun({ ids, again, setup }) {
  const { addAttempt } = useStore(), [at, setAt] = useState(0), [item, setItem] = useState(() => plainItem(ids[0])), [shown, setShown] = useState(false), [up, setUp] = useState(0), [lives, setLives] = useState(LIVES), [run, setRun] = useState(0), [healed, setHealed] = useState(false), [record, setRecord] = useState(false), next = useRef()
  const q = question[item.id], ok = shown && grade(q, item.a, terms).ok, end = up === STEPS ? 'won' : !lives ? 'lost' : '', level = Math.floor(up / 2)
  useEffect(() => { if (shown) next.current?.focus({ preventScroll: true }) }, [shown])
  const check = () => {
    if (shown || item.a === null) return
    const good = grade(q, item.a, terms).ok; setShown(true); addAttempt(item)
    const heal = good && (run + 1) % BACK === 0 && lives < LIVES; setHealed(heal); setRun(good ? run + 1 : 0)
    if (good) { setUp(up + 1); if (heal) setLives(lives + 1); if (best('game-climb', up + 1)) setRecord(true); play(up + 1 === STEPS ? 'win' : up % 2 ? 'up' : 'good') } else { setLives(lives - 1); play('bad') }
  }
  const go = () => { setItem(plainItem(ids[(at + 1) % ids.length])); setAt(at + 1); setShown(false); scrollTo(0, 0) }
  return <main className="w narrow"><h1 className="sr">Food chain climb</h1><div className="bar"><span className="lives" role="img" aria-label={`${lives} ${lives === 1 ? 'life' : 'lives'} left`}>{Array.from({ length: LIVES }, (_, i) => <Heart key={i} on={i < lives} />)}</span><span><Sound /> <button className="link" onClick={setup}>Quit</button></span></div>
    <ol className="climb" aria-label={`You are at ${CHAIN[level][0]}, ${up} of ${STEPS} steps`}>{CHAIN.map(([name, j], i) => <li key={name} className={i === level ? 'here' : i < level ? 'under' : ''}><svg viewBox="0 0 48 48" aria-hidden="true" key={i === level ? 'on' : 'off'}>{FACES[i]}</svg><b>{name}</b><small>{j}</small>{i < 4 && <i style={{ width: `${50 * Math.min(2, Math.max(0, up - 2 * i))}%` }} />}</li>)}</ol>
    {end && <section className="notice" role="status">{end === 'won' && <Burst />}<h2>{end === 'won' ? 'You made it to the hawk!' : `You got as far as the ${CHAIN[level][0].toLowerCase()}`}</h2><p>{end === 'won' ? 'Notice the energy on each step. Only about 10% passes to the next level, so food chains are short.' : `You climbed ${up} of ${STEPS} steps. The explanation for the last question is below.`}{record && ' That\'s a new best!'}</p><More again={again} setup={setup} /></section>}
    {shown ? <><p className={'verdict ' + (ok ? 'good' : 'bad')} role="status">{ok ? <>Correct.{up % 2 === 0 ? ` You're a ${CHAIN[level][0].toLowerCase()} now!` : ' One more to move up.'}{healed && ' You won back a life.'}</> : 'Not quite. You lost a life.'}</p><Explained item={item} ok={ok} /></> : <Ask item={item} onChange={a => setItem({ ...item, a })} onEnter={check} />}
    {!end && <div className="btns foot">{shown ? <button ref={next} className="btn" onKeyDown={e => e.repeat && e.preventDefault()} onClick={go}>Next question</button> : <button className="btn" disabled={item.a === null} onClick={check}>Check</button>}</div>}</main>
}
const plainItem = id => makeItem(question[id], () => .99)

const PLOTS = 6
export function Plant() {
  const [pool, setPool] = useState(null), [deck, setDeck] = useState([]), [n, setN] = useState(0)
  // Words don't repeat until the whole pool has been used.
  const deal = p => { const left = p === pool ? deck.slice(PLOTS) : []; setPool(p); setDeck(left.length >= PLOTS ? left : [...left, ...shuffle(p.filter(w => !left.includes(w)))]); setN(n + 1); scrollTo(0, 0) }
  if (!pool) return <Setup vocab title="Save the plant" how={`Fill a window box with ${PLOTS} flowers. Read the meaning and guess the word one letter at a time.`} start={deal} go="Start planting"><ul className="rules"><li>Each right letter makes the plant grow.</li><li>A wrong letter uses 1 water. Four right letters in a row give 1 back.</li><li>Finish a word with no misses or hints to grow a perfect flower.</li></ul></Setup>
  return <Garden key={n} words={deck.slice(0, PLOTS)} again={() => deal(pool)} setup={() => { setPool(null); setDeck([]) }} />
}

// [petals, petal length, petal width, petal color, center color]
const FLOWERS = [[5, 9, 7, '#f472a6', '#ffe08a'], [10, 11, 3.6, '#e8e4d4', '#f0b93a'], [6, 10, 5.5, '#a583e8', '#ffe08a'], [14, 12, 3.2, '#f5bd3d', '#7a4a24'], [5, 9, 7, '#ef6a5a', '#ffe08a'], [8, 10, 4.2, '#5aa9e0', '#fff0b8']], TALL = 82, SIDE = [[.16, -1], [.3, 1], [.44, -1], [.58, 1], [.72, -1]]
/** One pot. `grown` goes from 0 to 1, and `water` from 6 to 0 makes the plant droop and turn yellow. */
function Pot({ i, grown, water, state, now }) {
  const part = .2 + .8 * grown, dead = state === 'dead', [n, long, wide, petal, middle] = FLOWERS[i]
  return <g transform={`translate(${30 + i * 60} 150)`} className={now ? 'pot now' : 'pot'}>
    {state !== 'empty' && <g className="lean" style={{ transform: `rotate(${dead ? 60 : (WATER - water) * 5}deg)`, '--leaf': dead ? '#8a7250' : `color-mix(in srgb, #4fae66, #b9a13c ${(WATER - water) * 15}%)` }}>
      <rect className="stalk" x="-2" y={-TALL} width="4" height={TALL} rx="2" style={{ transform: `scaleY(${part})` }} />
      {SIDE.map(([at, s]) => <path key={at} className="side" d={`M0 0q${s * 6} -11 ${s * 20} -8q${s * -5} 11 ${s * -20} 8z`} style={{ transform: `translateY(${-at * TALL}px) scale(${part > at + .06 ? 1 : 0})` }} />)}
      <g className="tip" style={{ transform: `translateY(${-part * TALL}px)` }}>{state === 'flower' || state === 'perfect' ? <g className="open">{Array.from({ length: n }, (_, k) => <ellipse key={k} cx="0" cy={-long * .85} rx={wide} ry={long * .8} fill={petal} transform={`rotate(${360 / n * k})`} />)}<circle r="5" fill={middle} />{state === 'perfect' && <g className="shine">{[0, 60, 120, 180, 240, 300].map(a => <path key={a} d="M0 -24v-5" transform={`rotate(${a})`} />)}</g>}</g> : <ellipse className="bud" cy="-3" rx="4" ry="6" />}</g></g>}
    <path d="M-17 4h34l-4 22h-26z" fill="#c4744a" /><path d="M-20 -2h40v8h-40z" fill="#a95d37" /></g>
}
const Box = ({ pots, at, label }) => <svg className="window" viewBox="0 0 360 192" role="img" aria-label={label}><rect className="sky" width="360" height="192" rx="14" /><circle className="sun" cx="326" cy="28" r="14" /><rect className="sill" y="174" width="360" height="18" />{pots.map((p, i) => <Pot key={i} i={i} {...p} now={i === at} />)}</svg>
const Drop = ({ on }) => <svg className={on ? 'drip' : 'drip gone'} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c5 6 8 9.5 8 13a8 8 0 0 1-16 0c0-3.5 3-7 8-13z" /></svg>
const EMPTY = { state: 'empty', grown: 0, water: WATER }, bloomed = p => p.state === 'flower' || p.state === 'perfect'

function Garden({ words: list, again, setup }) {
  const [done, setDone] = useState([]), [moves, setMoves] = useState([]), [end, setEnd] = useState(null), after = useRef(), live = useRef(), size = list.length, at = Math.min(done.length, size - 1), w = list[at]
  const rows = useMemo(() => tiles(w), [w]), need = useMemo(() => [...new Set(rows.flat().filter(isLetter))], [rows]), s = tend(need, moves), last = moves.at(-1), tried = moves.map(m => m.c), wrong = last && !last.hint && !need.includes(last.c)
  const now = { state: s.won ? s.perfect ? 'perfect' : 'flower' : s.over ? 'dead' : 'growing', grown: s.got.size / need.length, water: s.water }
  const move = m => {
    if (end || s.over || tried.includes(m.c)) return
    const t = tend(need, [...moves, m]); setMoves([...moves, m]); play(t.won ? t.perfect ? 'win' : 'up' : t.over || !m.hint && !need.includes(m.c) ? 'bad' : 'good')
  }
  const hint = () => { const rest = need.filter(c => !s.got.has(c)); move({ c: rest[Math.floor(Math.random() * rest.length)], hint: true }) }
  const next = () => {
    const all = [...done, { ...now, w }]; setDone(all); setMoves([]); scrollTo(0, 0)
    if (all.length < size) return
    const n = all.filter(bloomed).length, old = read(), grown = (old.grown || 0) + n; local.set(GAMES, { ...old, grown }); setEnd({ n, grown, record: n > 0 && best(KEY['game-plant'], n) }); if (n) play('win')
  }
  live.current = c => move({ c })
  useEffect(() => { const key = e => { if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return; if (/^[a-z]$/i.test(e.key)) live.current(e.key.toUpperCase()) }; addEventListener('keydown', key); return () => removeEventListener('keydown', key) }, [])
  useEffect(() => { if (s.over) after.current?.focus({ preventScroll: true }) }, [s.over])
  const pots = Array.from({ length: size }, (_, i) => done[i] || (i === at && !end ? now : EMPTY)), label = `A window box. ${pots.filter(bloomed).length} of ${size} plants have bloomed.` + (end ? '' : ` This plant has ${s.water} of ${WATER} water left.`)
  if (end) {
    const lost = done.filter(p => !bloomed(p)), perfect = done.filter(p => p.state === 'perfect').length
    return <main className="w narrow"><h1>{end.n === size ? 'Your garden is full!' : end.n ? 'Your garden' : 'Nothing bloomed this time'}</h1><div className="scene">{end.n > 0 && <Burst />}<Box pots={pots} at={-1} label={label} /></div>
      <p className="score-line" role="status"><b>{end.n} of {size} bloomed</b>{perfect > 0 && `, and ${perfect} ${perfect === 1 ? 'was' : 'were'} perfect`}.{end.record && ' That\'s a new best!'} You have grown {end.grown} {end.grown === 1 ? 'flower' : 'flowers'} so far.</p><More again={again} setup={setup} />
      {lost.length > 0 && <section><h2 className="band">Words to look at again</h2><dl className="words">{lost.map(({ w }) => <div key={w.term}><dt><Slash>{both(w)}</Slash></dt><dd>{w.def}</dd></div>)}</dl></section>}</main>
  }
  return <main className="w narrow"><h1 className="sr">Save the plant</h1><div className="bar"><span>Plant {at + 1} of {size}</span><span><Sound /> <button className="link" onClick={setup}>Quit</button></span></div>
    <div className={'scene' + (wrong ? ' shake' : '')} key={wrong ? moves.length : 'still'}>{s.won && s.perfect && <Burst n={18} />}<Box pots={pots} at={at} label={label} /></div>
    <div className="garden"><h2 className="ask">{w.def}</h2>
      <div className="letters" role="img" aria-label={'Word so far: ' + rows.map(r => r.map(c => !isLetter(c) || s.over || s.got.has(c) ? c : 'blank').join(' ')).join(', ')}>{rows.map((r, i) => <span key={i}>{r.map((c, j) => isLetter(c) ? <b key={j} className={s.got.has(c) ? 'got' : s.over ? 'lost' : ''}>{s.over || s.got.has(c) ? <em>{c}</em> : ''}</b> : <i key={j}>{c}</i>)}</span>)}</div>
      {s.over ? <div role="status"><p className={'verdict ' + (s.won ? 'good' : 'bad')}>{s.won ? s.perfect ? 'A perfect flower!' : 'It bloomed!' : 'The plant dried out'}</p><p>{s.won ? '' : <>The word was <b>{both(w)}</b>. </>}{w.ex && <><b>Example:</b> {w.ex}</>}</p><div className="btns"><button ref={after} className="btn" onKeyDown={e => e.repeat && e.preventDefault()} onClick={next}>{at + 1 < size ? 'Next plant' : 'See your garden'}</button></div></div>
        : <><div className="tend"><span className="supply" role="img" aria-label={`${s.water} water left`}>{Array.from({ length: WATER }, (_, i) => <Drop key={i} on={i < s.water} />)}</span><button className="link" disabled={s.water <= 2} onClick={hint}>Show a letter (uses 2 water)</button></div>
          <p role="status" className="hint">{!last ? 'Pick a letter to start growing.' : last.hint ? `${last.c} is in the word.` : wrong ? `There's no ${last.c}.${s.water === 1 ? ' One more miss and the plant dries out.' : ''}` : s.gift ? `${last.c} is right. That's 4 in a row, so you got 1 water back.` : `${last.c} is right.${s.run > 1 ? ` ${s.run} in a row.` : ''}`}</p></>}</div>
    {!s.over && <div className="abc" role="group" aria-label="Letters">{[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(c => <button key={c} disabled={tried.includes(c)} className={tried.includes(c) ? need.includes(c) ? 'ok' : 'no' : ''} onClick={() => move({ c })}>{c}</button>)}</div>}</main>
}

export function Match() {
  const [pool, setPool] = useState(null), [round, setRound] = useState([]), [n, setN] = useState(0), [run, setRun] = useState([0, 0]), [record, setRecord] = useState(false)
  const deal = p => { setPool(p); const fresh = p.filter(w => !round.includes(w)); setRound(shuffle(fresh.length >= 6 ? fresh : p).slice(0, 6)); setN(n + 1) }
  const mark = ok => { play(ok ? 'good' : 'bad'); const k = ok ? run[0] + 1 : 0; setRun([k, Math.max(run[1], k)]); if (best('game-match', k)) setRecord(true); if (!ok) setRecord(false) }
  if (!pool) return <Setup vocab title="Matching" how="Connect each word to its meaning. Drag a wire on a computer, or tap one side and then the other. How many can you get in a row?" start={p => { setRun([0, 0]); deal(p) }} />
  return <main className="w"><div className="bar"><h1>Matching</h1><span><Sound /> <button className="link" onClick={() => setPool(null)}>Change chapters</button></span></div><p className="run" role="status"><b key={run[0]} className={run[0] ? 'hit' : ''}>{run[0]}</b> in a row{record && run[0] > 1 ? '. That\'s your best yet!' : run[1] > run[0] ? `. Longest this time: ${run[1]}` : ''}</p>
    <MatchRound key={n} words={round} onMark={mark} onDone={() => { deal(pool); scrollTo(0, 0) }} /></main>
}
