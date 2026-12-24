import { useEffect, useRef, useState } from 'react'
import { KINDS, ROMAN, columnValence, elements, findable } from '../../shared/elements.js'

const GROUPS = Array.from({ length: 18 }, (_, i) => i + 1), PERIODS = [1, 2, 3, 4, 5, 6, 7]
const small = matchMedia('(max-width:760px)')
function useSmall() {
  const [is, set] = useState(small.matches)
  useEffect(() => { const f = () => set(small.matches); small.addEventListener('change', f); return () => small.removeEventListener('change', f) }, [])
  return is
}

/**
 * The table itself. With `pick`, each element is a button. Small screens leave out the middle metals until asked.
 * Group and period numbers use digits, and the class valence numbers use Roman numerals.
 */
export function Table({ pick, on, kind, setKind, marks = {}, inset, children }) {
  const tiny = useSmall(), [all, setAll] = useState(false), short = tiny && !all
  const col = g => short ? (g < 3 ? g + 1 : g < 13 ? 4 : g - 8) : g + 1, groups = short ? GROUPS.filter(g => g < 3 || g > 12) : GROUPS
  const Cell = pick ? 'button' : 'div', shown = elements.filter(e => !short || e.main)
  return <>{tiny && inset}<div className="pt-scroll" tabIndex={tiny && all ? 0 : undefined} role={tiny && all ? 'region' : undefined} aria-label={tiny && all ? 'Periodic table, scrolls sideways' : undefined}><div className={'pt' + (short ? ' short' : '') + (tiny && all ? ' wide' : '')}>
    <span className="pt-side" style={{ gridArea: '1 / 1' }}>Group</span><span className="pt-side pt-val" style={{ gridArea: '2 / 1' }}>Valence</span>
    {groups.map(g => <span key={g} className={'pt-top' + (on?.group === g ? ' now' : '')} style={{ gridArea: `1 / ${col(g)}` }}>{g}</span>)}
    {groups.map(g => <span key={g} className={'pt-top pt-val' + (on?.group === g ? ' now' : '')} style={{ gridArea: `2 / ${col(g)}` }}>{ROMAN[columnValence(g)]}</span>)}
    {short && <><span className="pt-top" style={{ gridArea: '1 / 4' }}>3–12</span><span className="pt-top pt-val" style={{ gridArea: '2 / 4' }}>III</span><button className="pt-gap" style={{ gridArea: '6 / 4 / 10 / 5' }} onClick={() => setAll(true)}><span>Middle metals</span></button></>}
    {!tiny && inset && <div className="pt-inset">{inset}</div>}
    {PERIODS.map(p => <span key={p} className={'pt-side' + (on?.period === p ? ' now' : '')} style={{ gridArea: `${p + 2} / 1` }}><small>Period</small>{p}</span>)}
    {!short && [6, 7].map(p => <span key={p} className="pt-ref" style={{ gridArea: `${p + 2} / 4` }}>{p === 6 ? '57–71' : '89–103'}</span>)}
    {shown.map(e => <Cell key={e.z} data-z={e.z} className={`el k-${e.kind}${on === e ? ' picked' : ''}${kind && kind !== e.kind ? ' dim' : ''}${marks[e.z] ? ' ' + marks[e.z] : ''}`} style={{ gridArea: e.below === null ? `${e.period + 2} / ${col(e.group)}` : `${e.period + 5} / ${e.below + 4}` }}
      {...(pick ? { onClick: () => pick(e), 'aria-pressed': on === e, 'aria-label': `${e.name}, ${e.symbol}, number ${e.z}` } : { role: 'img', 'aria-label': `${e.name}, ${e.symbol}, number ${e.z}, period ${e.period}, group ${e.group}` })} title={e.name}><small>{e.z}</small><b>{e.symbol}</b><small className="mass">{e.mass}</small></Cell>)}
  </div></div>
    {tiny && <button className="link pt-more" onClick={() => setAll(!all)}>{all ? 'Hide the middle metals' : 'Show the middle metals'}</button>}
    {children}
    <ul className="past pt-key" aria-label="Color key">{Object.entries(KINDS).map(([k, t]) => <li key={k}>{setKind ? <button aria-pressed={kind === k} className={kind === k ? 'now' : ''} onClick={() => { setKind(kind === k ? '' : k); if (tiny && ['transition', 'lanthanide', 'actinide', 'unknown'].includes(k)) setAll(true) }}><i className={'k-' + k} />{t}</button> : <span><i className={'k-' + k} />{t}</span>}</li>)}</ul></>
}

const Notes = () => <p className="hint">Hydrogen and helium are the exceptions. Hydrogen is above the alkali metals, but it is a nonmetal with 1 valence electron. Helium is under VIII, but it has only 2, which fill its one ring.</p>

/** Bohr model: every ring with its electrons, and the outer ring in pink. */
function Atom({ e }) {
  const n = e.rings.length, gap = Math.min(30, 84 / n), R = i => 32 + gap * (i + 1)
  return <svg className="atom" viewBox="-122 -122 244 244" role="img" aria-label={`${e.name} atom. Electrons in each ring, from the inside: ${e.rings.join(', ')}.`}>
    {e.rings.map((k, i) => { const r = R(i), out = i === n - 1; return <g key={i} className={out ? 'outer' : ''}><circle r={r} fill="none" stroke="currentColor" strokeOpacity=".55" strokeWidth={out ? 2 : 1.3} />{Array.from({ length: k }, (_, j) => { const a = 2 * Math.PI * j / k - Math.PI / 2 + i * .3; return <circle key={j} cx={r * Math.cos(a)} cy={r * Math.sin(a)} r={Math.min(out ? 5 : 4, 2.7 * r / k + .4)} fill="currentColor" /> })}</g> })}
    <circle r="26" className="nucleus" /><text y="7" textAnchor="middle" fontSize="20" fontWeight="800" fill="#fff">{e.symbol}</text></svg>
}

const plural = (n, t) => `${n} ${t}${n === 1 ? '' : 's'}`
function bonding(e) {
  if (e.z === 1) return 'It needs 1 more electron to fill its only ring, which holds 2.'
  if (e.z === 2) return 'Its only ring is full with 2 electrons, so it almost never bonds.'
  if (!e.main || e.period > 5) return ''
  if (e.valence === 8) return 'Its outer ring is full, so it almost never bonds.'
  if (e.kind === 'metalloid' || e.valence === 4) return 'It often shares electrons in covalent bonds.'
  return e.valence < 4 ? `It tends to give away ${e.valence === 1 ? 'that electron' : `those ${e.valence} electrons`} in ionic bonds.` : `It needs ${8 - e.valence} more to fill its outer ring. It can gain electrons in ionic bonds or share them in covalent bonds.`
}

const single = t => t.replace('gases', 'gas').replace(/(metal|loid|gen|ide)s/g, '$1')

/** The atom with its rings and valence electrons, which fits in the empty space at the top of the table. */
const Summary = ({ e }) => <div className="pt-sum" aria-live="polite"><Atom e={e} /><div><h3>{e.name} ({e.symbol})</h3><p>{single(KINDS[e.kind])}</p>
  <dl><div><dt>Rings</dt><dd>{e.period}</dd></div><div><dt>Valence electrons</dt><dd>{e.valence}</dd></div></dl></div></div>

const Facts = ({ e }) => <div className="pt-facts"><dl>{[['Atomic number', e.z], ['Atomic mass', e.mass], ['Protons', e.z], ['Period', e.period], ['Group', e.group], ['Electrons in each ring', e.rings.join(', ')]].map(([t, v]) => <div key={t}><dt>{t}</dt><dd>{v}</dd></div>)}</dl>
  {bonding(e) && <p>{bonding(e)}</p>}
  {!e.main && <p className="hint">In class, all the middle metals count as III. That is a shortcut. The drawing shows this atom's real rings, so its outer ring may not match.</p>}
  {e.mass.startsWith('[') && <p className="hint">Brackets mean every isotope is radioactive, so this is the mass number of a long-lasting one.</p>}</div>

const another = last => { const list = findable.filter(e => e !== last); return list[Math.floor(Math.random() * list.length)] }

/** Explore any element, or find the one that matches a number of rings and valence electrons. */
export default function Elements() {
  const [mode, setMode] = useState('explore'), [on, setOn] = useState(() => elements[5]), [kind, setKind] = useState(''), [goal, setGoal] = useState(() => another()), [miss, setMiss] = useState(null), [won, setWon] = useState(false), [score, setScore] = useState(0)
  const find = mode === 'find', next = () => { setGoal(another(goal)); setMiss(null); setWon(false) }
  const guess = e => { if (won) return; if (e === goal) { setWon(true); setScore(score + 1); setMiss(null) } else setMiss(e) }
  const why = miss && (miss.z === 2 ? 'Helium is an exception. It has 1 ring and 2 valence electrons.' : `${miss.name} is in period ${miss.period} under ${ROMAN[miss.valence]}, so it has ${plural(miss.period, 'ring')} and ${plural(miss.valence, 'valence electron')}. ${miss.period !== goal.period && miss.valence !== goal.valence ? 'Check the row and the column.' : miss.period !== goal.period ? 'The column is right. Check the row.' : 'The row is right. Check the column.'}`)
  return <div className="elements"><div className="bins big" role="group" aria-label="What to do"><button className={find ? '' : 'on'} aria-pressed={!find} onClick={() => setMode('explore')}>Explore</button><button className={find ? 'on' : ''} aria-pressed={find} onClick={() => setMode('find')}>Find the element</button></div>
    {find ? <div className="step" role="status"><b>{won ? 'Correct!' : `Find it${score ? `. ${score} found so far` : ''}`}</b><p>{won ? `${goal.name} has ${plural(goal.period, 'ring')} because it is in period ${goal.period}, and ${plural(goal.valence, 'valence electron')} because it is under ${ROMAN[goal.valence]}.` : `Choose the element with ${plural(goal.period, 'ring')}, counting the outer one, and ${plural(goal.valence, 'valence electron')}.`}</p>{why && <p>Not quite. {why}</p>}{won && <button className="btn" onClick={next}>Next one</button>}</div>
      : null}
    <Table inset={!find && <Summary e={on} />} pick={find ? guess : setOn} on={find ? (won ? goal : null) : on} kind={kind} setKind={setKind} marks={find ? { ...(miss && { [miss.z]: 'missed' }) } : undefined}>{!find && <Facts e={on} />}</Table><Notes /></div>
}

/** The reference table on quiz questions, opened the same way as the calculator. */
export function TableButton({ about }) {
  const [open, setOpen] = useState(false), box = useRef(), opener = useRef()
  useEffect(() => { if (open) box.current?.focus({ preventScroll: true }) }, [open])
  const close = () => { setOpen(false); setTimeout(() => opener.current?.focus({ preventScroll: true })) }
  if (!open) return <button ref={opener} className="btn table-open" onClick={() => setOpen(true)}>Periodic table</button>
  return <section className="table-pop" ref={box} tabIndex="-1" role="dialog" aria-label="Periodic table" onKeyDown={e => e.key === 'Escape' && close()}>
    <div className="bar"><b>Periodic table</b><button className="link" onClick={close}>Close</button></div>
    {about && <p className="about">{about}</p>}<Table /><p className="hint">Rings = period. Valence electrons = Roman numeral. Counting the middle metals as III is a class shortcut. Exceptions: hydrogen is a nonmetal, and helium has 2 valence electrons.</p></section>
}
