import { useState } from 'react'
import { makeItem } from '../../shared/quiz.js'
import { grade } from '../../shared/grade.js'
import { question, terms } from '../data.js'
import { useStore } from '../store.jsx'
import { Ask, Explained } from './Question.jsx'

const HEX = '0,-29 25,-14.5 25,14.5 0,29 -25,14.5 -25,-14.5', PENTAGON = '16,-17 32,-5 26,14 6,14 0,-5'
const AMINO = [['Gly', 'a'], ['Ser', 'b'], ['Lys', 'c'], ['Val', 'd'], ['Phe', 'e']], BASES = ['A', 'T', 'G', 'C', 'A']

const Sugar = () => <><polygon points={HEX} className="pc a" /><text y="5">Sugar</text></>
const Acid = ({ i }) => <><circle r="27" className={'pc ' + AMINO[i][1]} /><text y="5">{AMINO[i][0]}</text></>
const Nucleotide = ({ i }) => <><path d="M-10 -5H2M16 14V32" className="stem" /><circle cx="-20" cy="-5" r="13" className="pc d" /><text x="-20" y="0">P</text><polygon points={PENTAGON} className="pc a" /><rect x="2" y="32" width="28" height="30" rx="5" className={'pc ' + (i % 2 ? 'b' : 'c')} /><text x="16" y="52">{BASES[i]}</text></>
// The last fatty acid has a double bond, which bends it.
const Tail = ({ i }) => <><path d={i === 2 ? 'M0 0L20 -9L40 0L60 -9L80 0L100 0L118 12L134 6L150 20L166 14L182 28' : 'M0 0' + Array.from({ length: 12 }, (_, n) => `L${20 * (n + 1)} ${n % 2 ? 0 : -9}`).join('')} className="tail" />{i === 2 && <path d="M80 7H98" className="tail" />}<circle r="7" className="pc b" /></>

/** What each type is made of, and what the picture says after each join. */
const TYPES = {
  carb: { name: 'Carbohydrate', plural: 'Carbohydrates', unit: 'simple sugar', units: 'simple sugars', Piece: Sugar, bond: 'glycosidic bond', max: 4,
    key: 'Each hexagon is a glucose molecule, which is a simple sugar (monosaccharide).', task: ['Build a chain of 4 simple sugars.', 3],
    say: n => n === 0 ? 'One simple sugar is a monomer.' : n === 1 ? 'Two simple sugars make a double sugar, such as maltose.' : `${n + 1} simple sugars make the start of a polymer. Starch, glycogen and cellulose have hundreds or thousands.` },
  lipid: { name: 'Lipid', plural: 'Lipids', unit: 'fatty acid', units: 'fatty acids', Piece: Tail, bond: 'ester bond', max: 3,
    key: 'The block is glycerol. Each zigzag is a fatty acid, a long chain of carbon and hydrogen.', task: ['Build a whole fat, and count the water released.', 3],
    say: n => n === 0 ? 'Glycerol has room for 3 fatty acids.' : n < 3 ? `Glycerol now holds ${n} fatty acid${n > 1 ? 's' : ''}. There is room for ${3 - n} more.` : 'This fat is finished. It isn\'t a polymer, because it can\'t keep growing into a chain of repeating units. The bent fatty acid has a double bond, so it\'s unsaturated.' },
  protein: { name: 'Protein', plural: 'Proteins', unit: 'amino acid', units: 'amino acids', Piece: Acid, bond: 'peptide bond', max: 4,
    key: 'Each circle is an amino acid. The colors show different kinds, such as glycine (Gly) and serine (Ser).', task: ['Make a chain with exactly 3 bonds.', 3],
    say: n => n === 0 ? 'One amino acid is a monomer.' : n === 1 ? 'Two amino acids are joined by one peptide bond.' : `${n + 1} amino acids make a short polypeptide, which is a polymer. A real protein often has hundreds, and it folds into a shape.` },
  nucleic: { name: 'Nucleic acid', plural: 'Nucleic acids', unit: 'nucleotide', units: 'nucleotides', Piece: Nucleotide, bond: 'phosphodiester bond', max: 4,
    key: 'Each nucleotide has a phosphate group (P), a sugar (pentagon) and a base (A, T, G or C).', task: ['Release 4 water molecules.', 4],
    say: n => n === 0 ? 'One nucleotide is a monomer.' : n === 1 ? 'Two nucleotides are joined, sugar to phosphate.' : `${n + 1} nucleotides make the start of one strand, which is a polymer. DNA has two strands twisted together.` },
}
const some = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

/** Join the building blocks of a macromolecule one at a time. A water molecule leaves with each new bond, and goes back in when one breaks. */
export function Builder() {
  const [kind, setKind] = useState('carb'), [n, setN] = useState(0), [last, setLast] = useState(''), [met, setMet] = useState([])
  const t = TYPES[kind], lipid = kind === 'lipid', full = n === t.max, [task, goal] = t.task, done = met.includes(kind)
  const pick = k => { setKind(k); setN(0); setLast('') }
  const go = d => { setN(n + d); setLast(d > 0 ? 'join' : 'break'); if (n + d === goal && !done) setMet([...met, kind]) }
  const spot = i => lipid ? [118 + (i >= n ? 34 : 0), 38 + i * 62] : [36 + i * 86 + (i > n ? 32 : 0), 74]
  const link = lipid ? i => [86, 38 + i * 62, 118] : i => [kind === 'nucleic' ? 36 + i * 86 + 28 : 36 + i * 86 + 26, kind === 'nucleic' ? 69 : 74, 36 + (i + 1) * 86 - (kind === 'nucleic' ? 33 : 26)]
  const shown = Array.from({ length: Math.min(lipid ? n + 1 : n + 2, lipid ? 3 : 5) }, (_, i) => i), at = link(last === 'join' ? n - 1 : n), what = t.say(n)
  return <div className="macro"><div className="bins big" role="group" aria-label="Type of macromolecule">{Object.entries(TYPES).map(([k, x]) => <button key={k} aria-pressed={k === kind} className={k === kind ? 'on' : ''} onClick={() => pick(k)}>{x.plural}</button>)}</div>
    <svg viewBox={`0 0 440 ${lipid ? 200 : 150}`} className="stage" role="img" aria-label={`${t.plural}: ${what}`}>
      {lipid && <><rect x="26" y="14" width="60" height="172" rx="12" className="pc a" /><text x="56" y="105">Glycerol</text></>}
      {Array.from({ length: n }, (_, i) => { const [x, y, to] = link(i); return <path key={kind + i} d={`M${x} ${y}H${to}`} className={'bond' + (last === 'join' && i === n - 1 ? ' new' : '')} /> })}
      {shown.map(i => <g key={kind + i} className="unit" style={{ transform: `translate(${spot(i)[0]}px,${spot(i)[1]}px)` }}><t.Piece i={i} /></g>)}
      {!full && (() => { const [x, y, to] = link(n); return <g className="ends"><text x={lipid ? 98 : kind === 'nucleic' ? x + 17 : x + 13} y={y + 5}>{lipid ? 'H' : 'OH'}</text><text x={lipid ? to + 20 : to + 21} y={y + 5}>{lipid ? 'OH' : 'H'}</text></g> })()}
      {last && <g key={last + n} className={'water ' + last}><rect x={(at[0] + at[2]) / 2 - 20} y={at[1] - 52} width="40" height="22" rx="11" /><text x={(at[0] + at[2]) / 2} y={at[1] - 36}>H₂O</text></g>}
    </svg>
    <p className="hint">{t.key}</p>
    <div className="btns"><button className="btn" disabled={full} onClick={() => go(1)}>Join {lipid ? 'a' : 'the next'} {t.unit}</button><button className="btn alt" disabled={!n} onClick={() => go(-1)}>Break a bond</button><button className="btn alt" disabled={!n} onClick={() => { setN(0); setLast('') }}>Start over</button></div>
    <div role="status"><p className="finding">{what}</p>
      <p>{last === 'join' ? <><b>Dehydration synthesis:</b> an OH and an H came off and made water, and a new {t.bond} formed.</> : last === 'break' ? <><b>Hydrolysis:</b> a water molecule went back in, and a {t.bond} broke.</> : `Join two pieces, then break them apart. Watch where the water goes.`}</p></div>
    <p className="tally"><span>Bonds: <b>{n}</b></span><span>Water released: <b>{n}</b></span></p>
    <div className={'step' + (done ? ' did' : '')}><b>{done ? 'Done!' : 'Try this'}</b><p>{task}{done && ` It took ${some(goal, 'bond')}, so ${some(goal, 'water molecule')} came out.`}</p>{done && met.length < 4 && <p>{some(4 - met.length, 'type')} left to try.</p>}{met.length === 4 && <p>You built all four types.</p>}</div></div>
}

const Icon = ({ k }) => <svg viewBox="-36 -36 72 72" className="pic" aria-hidden="true">{k === 'lipid' ? <><rect x="-30" y="-28" width="16" height="56" rx="4" className="pc a" />{[-20, 0, 20].map(y => <path key={y} d={`M-14 ${y}l10 -5l10 5l10 -5l10 5`} className="tail" />)}</> : k === 'nucleic' ? <g transform="translate(-2,-15) scale(.76)"><Nucleotide i={0} /></g> : k === 'carb' ? <polygon points={HEX} className="pc a" /> : <circle r="27" className="pc c" />}</svg>
const CHART = [['carb', 'C, H, O', 'Simple sugars (monosaccharides)', 'Starch, glycogen, cellulose', 'Glycosidic', 'Yes'], ['lipid', 'C, H, O (some have P)', 'Often glycerol and fatty acids', 'Fats and oils', 'Ester', 'No, not a repeating chain'], ['protein', 'C, H, O, N (often S)', 'Amino acids', 'Polypeptides, which fold into proteins', 'Peptide', 'Yes'], ['nucleic', 'C, H, O, N, P', 'Nucleotides', 'DNA and RNA', 'Phosphodiester', 'Yes']]
const HEADS = ['Type', 'Elements', 'Building block', 'What it builds', 'Bond name (good to know)', 'Is it a polymer?']

/** One row for each type of macromolecule. */
export const MacroChart = () => <><div className="scroll"><table className="stack mchart"><thead><tr>{HEADS.map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
  <tbody>{CHART.map(([k, ...cells]) => <tr key={k}><td data-l={HEADS[0]}><span className="who"><Icon k={k} /><b>{TYPES[k].plural}</b></span></td>{cells.map((c, i) => <td key={i} data-l={HEADS[i + 1]}>{c}</td>)}</tr>)}</tbody></table></div>
  <p className="hint">All four are covalent bonds. Their names are good to know, but no question asks you to name one.</p></>

/** Questions from the quiz bank, one at a time. Answers count toward the student's skills. */
export function QuickQuestions({ ids, count = true, as: As = 'h2' }) {
  const { addAttempt } = useStore(), [at, setAt] = useState(0), [item, setItem] = useState(() => makeItem(question[ids[0]])), [shown, setShown] = useState(false), [right, setRight] = useState(0)
  const q = question[item.id], ok = shown && grade(q, item.a, terms).ok, last = at === ids.length - 1
  const check = () => { if (item.a === null || shown) return; setShown(true); if (count) addAttempt(item); if (grade(q, item.a, terms).ok) setRight(right + 1) }
  const go = i => { setAt(i); setItem(makeItem(question[ids[i]])); setShown(false); if (!i) setRight(0) }
  return <section className="act quick"><As className="act-title">Quick questions<span className="done">{at + 1} of {ids.length}</span></As>
    {shown ? <><p className={'verdict ' + (ok ? 'good' : 'bad')} role="status">{ok ? 'Correct' : 'Not quite'}</p><Explained item={item} ok={ok} as="h3" /></> : <Ask item={item} onChange={(a, part) => setItem({ ...item, a, part })} onEnter={check} as="h3" />}
    {shown && last && <p role="status"><b>You got {right} of {ids.length} right.</b></p>}
    <div className="btns">{!shown ? <button className="btn" disabled={item.a === null} onClick={check}>Check</button> : last ? <button className="btn" onClick={() => go(0)}>Start again</button> : <button className="btn" onClick={() => go(at + 1)}>Next question</button>}</div></section>
}
