import { useEffect, useMemo, useRef, useState } from 'react'
import { climbList, isLetter, speedDeck, tiles } from '../../shared/games.js'
import { grade } from '../../shared/grade.js'
import { makeItem, shuffle } from '../../shared/quiz.js'
import { both, noTwins } from '../../shared/vocab.js'
import { askable, chapters, pickWords, question, terms, word, words } from '../data.js'
import { MatchRound } from '../parts/Activity.jsx'
import { ExtraToggle, useExtra } from '../parts/Extra.jsx'
import { Ask, Explained } from '../parts/Question.jsx'
import { Slash } from '../parts/Text.jsx'
import { GAMES, local, useStore } from '../store.jsx'

export const LIST = [
  ['game-speed', 'Speed round', 'Does the meaning fit the word? Get as many as you can in 60 seconds.'],
  ['game-climb', 'Food chain climb', 'Answer questions to climb from the grass to the hawk before you run out of lives.'],
  ['game-plant', 'Save the plant', 'Guess the word one letter at a time. Every wrong letter costs a leaf.'],
  ['game-match', 'Matching', 'Connect six words to their meanings.'],
]

const read = () => local.get(GAMES, {}) || {}
/** The best score so far in one game, and a way to offer a new one. It tells the game whether that was a record. */
const best = (game, score) => { const s = read(), old = s.best?.[game] || 0, is = score > old; if (is) local.set(GAMES, { ...s, best: { ...s.best, [game]: score } }); return is }

export function Games() {
  const top = read().best || {}, say = { 'game-speed': n => `Best: ${n} right`, 'game-climb': n => n > 7 ? `Best: reached the hawk` : `Best: ${n} of 8 steps`, 'game-plant': n => `Best: ${n} plant${n === 1 ? '' : 's'} in a row` }
  return <main className="w"><h1>Games</h1><p className="lead">Short games that use the same vocab and questions as the rest of the site.</p>
    <div className="rows games">{LIST.map(([h, t, d]) => <a key={h} href={'#' + h}><h2>{t}</h2><p>{d}</p>{top[h] > 0 && <p><b>{say[h](top[h])}</b></p>}</a>)}</div></main>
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
  const [deck, setDeck] = useState(() => speedDeck(pool, words)), [at, setAt] = useState(0), [log, setLog] = useState([]), [left, setLeft] = useState(SECONDS), [record, setRecord] = useState(false), [streak, setStreak] = useState([0, 0])
  const over = timed ? left <= 0 : log.length >= Math.min(UNTIMED, pool.length), card = deck[at], right = log.filter(x => x.ok).length, live = useRef()
  useEffect(() => { if (!timed) return; const t = setInterval(() => { if (!document.hidden) setLeft(l => Math.max(0, l - 1)) }, 1000); return () => clearInterval(t) }, [timed])
  useEffect(() => { if (over && right) setRecord(best('game-speed', right)) }, [over]) // eslint-disable-line
  const say = yes => {
    if (over) return
    const ok = yes === (card.k === card.d); setLog([...log, { ...card, ok }]); setStreak(([s, b]) => ok ? [s + 1, Math.max(b, s + 1)] : [0, b])
    if (at + 1 < deck.length) setAt(at + 1); else { setDeck(speedDeck(pool, words)); setAt(0) }
  }
  live.current = say
  useEffect(() => { const key = e => { if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); live.current(e.key === 'ArrowRight') } }; addEventListener('keydown', key); return () => removeEventListener('keydown', key) }, [])
  if (over) {
    const missed = [...new Map(log.filter(x => !x.ok).map(x => [x.k, x])).values()]
    return <main className="w narrow"><h1>{timed ? 'Time\'s up!' : 'Finished!'}</h1><p className="score-line" role="status"><b>{right} right</b> out of {log.length}. Longest streak: {streak[1]}.{record && ' That\'s a new best!'}</p><More again={again} setup={setup} />
      {missed.length > 0 && <section><h2 className="band">Words to look at again</h2><dl className="words">{missed.map(x => <div key={x.k}><dt><Slash>{both(word[x.k])}</Slash></dt><dd>{word[x.k].def}</dd></div>)}</dl></section>}</main>
  }
  const last = log.at(-1)
  return <main className="w narrow"><div className="bar"><span>{timed ? <span role="timer">{left} seconds left</span> : `Card ${log.length + 1} of ${Math.min(UNTIMED, pool.length)}`}{' '}<small className="count">{right} right{streak[0] > 2 && `, ${streak[0]} in a row`}</small></span><button className="link" onClick={setup}>Quit</button></div>
    <div className="track" aria-hidden="true"><i style={{ width: `${timed ? 100 * left / SECONDS : 100 * log.length / Math.min(UNTIMED, pool.length)}%` }} /></div>
    <div className={'speed' + (last ? last.ok ? ' yes' : ' nope' : '')} key={log.length}><h1><Slash>{both(word[card.k])}</Slash></h1><p>{word[card.d].def}</p></div>
    <div className="pick2"><button className="btn alt" onClick={() => say(false)}>Doesn't fit</button><button className="btn" onClick={() => say(true)}>Fits</button></div>
    <p className="said" role="status">{last && (last.ok ? <span className="good">Correct</span> : <><span className="bad">Not quite.</span> {last.k === last.d ? <>That meaning did fit <b>{both(word[last.k])}</b>.</> : <>That meaning goes with <b>{both(word[last.d])}</b>, not {both(word[last.k])}.</>}</>)}</p>
    <p className="hint keys-hint">On a keyboard, press ← for doesn't fit and → for fits.</p></main>
}

const CHAIN = [['Grass', '10,000 J'], ['Cricket', '1,000 J'], ['Frog', '100 J'], ['Snake', '10 J'], ['Hawk', '1 J']], STEPS = 8, LIVES = 3
export function Climb() {
  const [ids, setIds] = useState(null), [n, setN] = useState(0), [pool, setPool] = useState([])
  const deal = list => { setPool(list); setIds(climbList(list, STEPS + LIVES)); setN(n + 1) }
  if (!ids) return <Setup title="Food chain climb" how={`Two right answers move you up one level. You start as grass, and ${STEPS} right answers make you a hawk. You have ${LIVES} lives, and the questions get harder.`} start={deal} go="Start climbing"><p className="hint">Take your time, because there's no timer. Your answers count toward your topics on the Progress page.</p></Setup>
  return <ClimbRun key={n} ids={ids} again={() => deal(pool)} setup={() => setIds(null)} />
}

function ClimbRun({ ids, again, setup }) {
  const { addAttempt } = useStore(), [at, setAt] = useState(0), [item, setItem] = useState(() => plainItem(ids[0])), [shown, setShown] = useState(false), [up, setUp] = useState(0), [lives, setLives] = useState(LIVES), [record, setRecord] = useState(false), next = useRef()
  const q = question[item.id], ok = shown && grade(q, item.a, terms).ok, end = up === STEPS ? 'won' : !lives ? 'lost' : '', level = Math.floor(up / 2)
  useEffect(() => { if (shown) next.current?.focus({ preventScroll: true }) }, [shown])
  const check = () => {
    if (shown || item.a === null) return
    const good = grade(q, item.a, terms).ok; setShown(true); addAttempt(item)
    if (good) { setUp(up + 1); if (best('game-climb', up + 1)) setRecord(true) } else setLives(lives - 1)
  }
  const go = () => { setItem(plainItem(ids[at + 1])); setAt(at + 1); setShown(false); scrollTo(0, 0) }
  return <main className="w narrow"><h1 className="sr">Food chain climb</h1><div className="bar"><span className="lives" role="img" aria-label={`${lives} ${lives === 1 ? 'life' : 'lives'} left`}>{Array.from({ length: LIVES }, (_, i) => <Heart key={i} on={i < lives} />)}</span><button className="link" onClick={setup}>Quit</button></div>
    <ol className="climb" aria-label={`You are at ${CHAIN[level][0]}, ${up} of ${STEPS} steps`}>{CHAIN.map(([name, j], i) => <li key={name} className={i === level ? 'here' : i < level ? 'under' : ''}><b>{name}</b><small>{j}</small>{i < 4 && <i style={{ width: `${50 * Math.min(2, Math.max(0, up - 2 * i))}%` }} />}</li>)}</ol>
    {end && <section className="notice" role="status"><h2>{end === 'won' ? 'You made it to the hawk!' : `You got as far as the ${CHAIN[level][0].toLowerCase()}`}</h2><p>{end === 'won' ? 'Notice the energy on each step. Only about 10% passes to the next level, so food chains are short.' : `You climbed ${up} of ${STEPS} steps. The explanation for the last question is below.`}{record && ' That\'s a new best!'}</p><More again={again} setup={setup} /></section>}
    {shown ? <><p className={'verdict ' + (ok ? 'good' : 'bad')} role="status">{ok ? 'Correct' : 'Not quite. You lost a life.'}</p><Explained item={item} ok={ok} /></> : <Ask item={item} onChange={a => setItem({ ...item, a })} onEnter={check} />}
    {!end && <div className="btns foot">{shown ? <button ref={next} className="btn" onKeyDown={e => e.repeat && e.preventDefault()} onClick={go}>Next question</button> : <button className="btn" disabled={item.a === null} onClick={check}>Check</button>}</div>}</main>
}
const plainItem = id => makeItem(question[id], () => .99)

const LEAVES = 6
export function Plant() {
  const [pool, setPool] = useState(null), [deck, setDeck] = useState([]), [saved, setSaved] = useState(0), [n, setN] = useState(0)
  if (!pool) return <Setup vocab title="Save the plant" how={`Read the meaning, then guess the word one letter at a time. The plant has ${LEAVES} leaves, and every wrong letter costs one. How many plants can you save in a row?`} start={p => { setPool(p); setDeck(shuffle(p)); setN(0); setSaved(0) }} />
  const next = won => { setSaved(won ? saved : 0); if (n + 1 < deck.length) setN(n + 1); else { setDeck(shuffle(pool)); setN(0) } }
  return <PlantRun key={deck[n].term + n} w={deck[n]} saved={saved} win={() => { setSaved(saved + 1); return best('game-plant', saved + 1) }} next={next} quit={() => setPool(null)} />
}

const LEAF = [[60, 118, -1], [60, 104, 1], [60, 88, -1], [60, 74, 1], [60, 58, -1], [60, 46, 1]]
const Drawing = ({ left, won }) => <svg className="plant" viewBox="0 0 120 170" role="img" aria-label={`A plant with ${left} of ${LEAVES} leaves left`}><path d="M60 136V34" fill="none" stroke={left ? '#4c9a5f' : '#8a7a5c'} strokeWidth="5" strokeLinecap="round" />
  {LEAF.map(([x, y, s], i) => <path key={i} className={i < left ? 'leaf' : 'leaf fell'} d={`M${x} ${y}q${s * 14} -20 ${s * 40} -14q${s * -10} 22 ${s * -40} 14z`} fill="#4c9a5f" />)}
  {won && <g className="bloom">{[0, 72, 144, 216, 288].map(a => <circle key={a} cx="60" cy="20" r="8" fill="#f472a6" transform={`rotate(${a} 60 30)`} />)}<circle cx="60" cy="30" r="6" fill="#ffe08a" /></g>}
  <path d="M34 134h52l-6 32H40z" fill="#c4744a" /><path d="M30 130h60v10H30z" fill="#a95d37" /></svg>

function PlantRun({ w, saved, win, next, quit }) {
  const rows = useMemo(() => tiles(w), [w]), need = useMemo(() => [...new Set(rows.flat().filter(isLetter))], [rows]), [tried, setTried] = useState([]), [record, setRecord] = useState(false), after = useRef(), live = useRef()
  const wrong = tried.filter(c => !need.includes(c)), left = LEAVES - wrong.length, won = need.every(c => tried.includes(c)), over = won || left <= 0
  const guess = c => { if (over || tried.includes(c)) return; const t = [...tried, c]; setTried(t); if (need.every(x => t.includes(x))) setRecord(win()) }
  live.current = guess
  useEffect(() => { const key = e => { if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return; if (/^[a-z]$/i.test(e.key)) live.current(e.key.toUpperCase()) }; addEventListener('keydown', key); return () => removeEventListener('keydown', key) }, [])
  useEffect(() => { if (over) after.current?.focus({ preventScroll: true }) }, [over])
  const last = tried.at(-1), n = last && rows.flat().filter(c => c === last).length
  return <main className="w narrow"><h1 className="sr">Save the plant</h1><div className="bar"><span>{saved} saved in a row</span><button className="link" onClick={quit}>Quit</button></div>
    <div className="garden"><Drawing left={Math.max(0, left)} won={won} /><div><p className="meta">Which word means this?</p><h2 className="ask">{w.def}</h2>
      <div className="letters" role="img" aria-label={'Word so far: ' + rows.map(r => r.map(c => !isLetter(c) || over || tried.includes(c) ? c : 'blank').join(' ')).join(', ')}>{rows.map((r, i) => <span key={i}>{r.map((c, j) => isLetter(c) ? <b key={j} className={tried.includes(c) ? 'got' : over ? 'lost' : ''}>{over || tried.includes(c) ? c : ''}</b> : <i key={j}>{c}</i>)}</span>)}</div>
      {over ? <div role="status"><p className={'verdict ' + (won ? 'good' : 'bad')}>{won ? 'You saved it!' : 'The plant lost its last leaf'}{record && ' New best!'}</p><p>{won ? '' : <>The word was <b>{both(w)}</b>. </>}{w.ex && <><b>Example:</b> {w.ex}</>}</p><div className="btns"><button ref={after} className="btn" onClick={() => next(won)}>Next plant</button><a className="btn alt" href="#games">All games</a></div></div>
        : <p role="status" className="hint">{last ? n ? `${last} is in the word${n > 1 ? ` ${n} times` : ''}.` : `There's no ${last}. ${left} ${left === 1 ? 'leaf' : 'leaves'} left.` : `${LEAVES} leaves left.`}</p>}</div></div>
    {!over && <div className="abc" role="group" aria-label="Letters">{[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(c => <button key={c} disabled={tried.includes(c)} className={tried.includes(c) ? need.includes(c) ? 'ok' : 'no' : ''} onClick={() => guess(c)}>{c}</button>)}</div>}</main>
}

export function Match() {
  const [pool, setPool] = useState(null), [round, setRound] = useState([]), [n, setN] = useState(0), deal = p => { setPool(p); setRound(shuffle(p).slice(0, 6)); setN(n + 1) }
  if (!pool) return <Setup vocab title="Matching" how="Connect each word to its meaning. Drag a wire on a computer, or tap one side and then the other." start={deal} />
  return <main className="w"><div className="bar"><h1>Matching</h1><button className="link" onClick={() => setPool(null)}>Change chapters</button></div><MatchRound key={n} words={round} onDone={() => { deal(pool); scrollTo(0, 0) }} /></main>
}
