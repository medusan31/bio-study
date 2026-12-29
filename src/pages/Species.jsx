import { useMemo, useState } from 'react'
import { DEPENDENT, INDEPENDENT, KINDS, YEARS, run } from '../../shared/species.js'
import { CalculatorButton } from '../parts/Calculator.jsx'
import { Lines } from '../parts/Chart.jsx'
import { Ask, Choice, Slider } from './Sims.jsx'

const cap = s => s[0].toUpperCase() + s.slice(1), pct = x => Math.round(x * 100) + '%', near = n => n < 1 ? 'fewer than 1' : Math.round(n).toLocaleString()
const factors = f => [['', 'None'], ...Object.entries(f).map(([k, x]) => [k, x.name])]
const begin = kind => ({ kind, start: KINDS[kind].start })

/** What the two populations do when nothing else happens. */
const PATTERN = {
  predation: 'More hares means more food, so the lynx increase a little later. Then the lynx eat so many hares that both fall, and the cycle repeats.',
  competition: 'The gray squirrels get more of the food, so the red squirrels slowly die out. This is competitive exclusion.',
  mutualism: 'Both populations grow larger together than either one could alone.',
  commensalism: 'The egrets do much better with cattle around. The cattle grow the same with or without egrets.',
  parasitism: 'The ticks grow because they have hosts. The deer level off lower than they would without ticks.',
}
/** What happens to each species when the other one isn't there. */
const ALONE = {
  predation: ['With no lynx, the hares level off at the largest number the area can support.', 'With no hares to eat, the lynx die out.'],
  competition: ['With no competition, the gray squirrels level off at about 100.', 'With no competition, the red squirrels level off at about 80 and don\'t die out.'],
  mutualism: ['Without sea anemones, the clownfish level off at about half as many.', 'Without clownfish, the sea anemones level off at about half as many.'],
  commensalism: ['Without cattle, there is less food for the egrets, so far fewer can live here.', 'Without egrets, the cattle grow just as they did before. That shows they aren\'t affected.'],
  parasitism: ['With no deer to live on, the ticks die out.', 'Without ticks, the deer level off at a higher number.'],
}

function tell(s, { hits, gone, end }) {
  const { names, times = [1, 1] } = KINDS[s.kind], out = [], dep = hits.find(h => h.type === 'dep'), ind = hits.filter(h => h.type === 'ind')
  if (!s.start[0] && !s.start[1]) return ['Both starting numbers are 0. Move a slider to add a species.']
  if (dep) {
    const n = Math.round(dep.before * times[dep.i]), died = Math.round(dep.before * dep.share * times[dep.i]), who = names[dep.i]
    out.push(`In year ${dep.year}, ${dep.factor.did.toLowerCase()} ${dep.share ? `${pct(dep.share)} of the ${who} (${died.toLocaleString()} of ${n.toLocaleString()})` : `none of the ${who}`}. ${dep.crowd > .6 ? 'They were crowded, so it hit hard.' : dep.crowd < .35 ? 'They weren\'t crowded, so it did little.' : 'They were only partly crowded.'}`)
  }
  if (ind.length) out.push(`In year ${ind[0].year}, ${ind[0].factor.did.toLowerCase()} ${pct(ind[0].share)} of the ${ind.map(h => names[h.i]).join(` and ${pct(ind[0].share)} of the `)}, crowded or not.`)
  const only = s.start.indexOf(0)
  if (only >= 0) out.push(ALONE[s.kind][1 - only])
  else if (!hits.length && !(s.kind === 'predation' && gone.some(g => g !== null))) out.push(PATTERN[s.kind])
  else {
    const lost = [0, 1].filter(i => gone[i] !== null), left = [0, 1].filter(i => gone[i] === null)
    out.push([...lost.map(i => `The ${names[i]} died out around year ${Math.max(1, Math.round(gone[i]))}.`), left.length && `By year ${YEARS} there are about ${left.map(i => `${near(end[i] * times[i])} ${names[i]}`).join(' and ')}.`].filter(Boolean).join(' '))
  }
  return out
}

const Compare = () => <section className="try"><h2>Does crowding matter?</h2><p>Here is what each factor does to 100 animals and to 20 animals in the same area. Look at the percentages.</p>
  <table className="stack"><thead><tr><th scope="col">Factor</th><th scope="col">Type</th><th scope="col">Crowded (100)</th><th scope="col">Not crowded (20)</th></tr></thead><tbody>
    {[[DEPENDENT, 'Density-dependent'], [INDEPENDENT, 'Density-independent']].flatMap(([f, type]) => Object.values(f).map(x => <tr key={x.name}><td><b>{x.name}</b></td><td data-l="Type">{type}</td>{[100, 20].map(n => <td key={n} data-l={n === 100 ? 'Crowded (100)' : 'Not crowded (20)'}>{pct(x.share(n / 100))} die ({Math.round(n * x.share(n / 100))})</td>)}</tr>))}</tbody></table>
  <p>A <b>density-dependent</b> factor kills a larger share when the population is crowded. A <b>density-independent</b> factor kills about the same share either way.</p></section>

export default function Species() {
  const [s, set] = useState({ ...begin('predation'), dep: '', depYear: 20, who: 0, ind: '', indYear: 40 }), k = KINDS[s.kind], up = x => set({ ...s, ...x })
  const result = useMemo(() => run(s), [s]), story = tell(s, result), high = Math.max(...result.pts.flat().map(p => p[1])), top = Math.max(60, Math.ceil(high * (s.dep || s.ind ? 1.35 : 1.12) / 20) * 20)
  const name = i => cap(k.names[i]) + (k.times?.[i] > 1 ? ' (hundreds)' : '')
  const events = [s.dep && { x: s.depYear, name: DEPENDENT[s.dep].name }, s.ind && { x: s.indYear, name: INDEPENDENT[s.ind].name }].filter(Boolean)
  return <main className="w species"><h1>Species interactions</h1><p className="lead">Put two species together and see what happens. Then add limiting factors.</p>
    <Choice legend="How do the two species interact?" value={s.kind} onChange={kind => up(begin(kind))} options={Object.entries(KINDS).map(([id, x]) => [id, x.title])} />
    <p className="roles">{k.about} {k.names.map((n, i) => <span key={n}><b>{cap(n)}:</b> {k.effects[i].toLowerCase()}</span>)}</p>
    <div className="helpers"><CalculatorButton /></div>
    <div className="sim"><div className="graph"><Lines x="Year" y="Individuals" max={top} height={innerWidth > 820 ? 360 : 230} events={events} series={[0, 1].map(i => ({ name: name(i), pts: result.pts[i] }))} label={story.join(' ')} /></div>
      <div className="finding" role="status">{story.map(t => <p key={t}>{t}</p>)}</div>
      <div className="controls">{[0, 1].map(i => <Slider key={s.kind + i} label={`${name(i)} at the start`} min="0" max={k.most[i]} step="1" value={s.start[i]} onChange={v => up({ start: s.start.map((x, j) => i === j ? v : x) })} />)}
        <Choice legend="Density-dependent factor" value={s.dep} onChange={dep => up({ dep })} options={factors(DEPENDENT)} />
        {s.dep && <><Choice legend="Which species does it hit?" value={s.who} onChange={who => up({ who })} options={k.names.map((n, i) => [i, cap(n)])} /><Slider label={`${DEPENDENT[s.dep].name} in year`} min="1" max="55" step="1" value={s.depYear} onChange={depYear => up({ depYear })} /></>}
        <Choice legend="Density-independent factor" value={s.ind} onChange={ind => up({ ind })} options={factors(INDEPENDENT)} />
        {s.ind && <><p className="hint">It hits both species.</p><Slider label={`${INDEPENDENT[s.ind].name} in year`} min="1" max="55" step="1" value={s.indYear} onChange={indYear => up({ indYear })} /></>}
        <div className="btns"><button className="btn alt" onClick={() => up({ ...begin(s.kind), dep: '', depYear: 20, who: 0, ind: '', indYear: 40 })}>Start over</button></div></div></div>
    <Compare />
    <section className="try"><h2>Try these</h2>
      <Ask q="Choose mutualism and give the clownfish a disease in year 2. Then move it to year 40. When does it kill a larger share?">In year 40. The clownfish are crowded by then, so the disease spreads easily. In year 2 there are only a few, so most of them never catch it. That makes disease density-dependent.</Ask>
      <Ask q="Do the same thing with a hard freeze. What changes?">The freeze kills 60% in both years. More fish die in year 40, but only because there are more fish. The share is the same, so a freeze is density-independent.</Ask>
      <Ask q="Choose predator and prey. Why do the lynx peak after the hares?">Lynx need plenty of hares before they can raise more young, so their numbers rise a little later. When the hares run low, the lynx run short of food and fall too.</Ask>
      <Ask q="Choose competition. Which species wins, and what happens if you set the winner to 0?">The gray squirrels win and the red squirrels die out, because both need the same food. With no gray squirrels, the red squirrels do fine. Two species can't hold exactly the same niche in the same place.</Ask>
      <Ask q="How could you show that commensalism doesn't affect the cattle?">Set the egrets to 0. The cattle line doesn't change. Now set the cattle to 0 instead. The egrets level off much lower, so they are the ones that benefit.</Ask></section>
    <div className="btns"><a className="btn alt" href="#chapter-5-2">Read about limiting factors (5.2)</a><a className="btn alt" href="#chapter-6-1">Read about interactions (6.1)</a></div>
    <p className="hint">This is a simple model with made-up numbers. In nature the line isn't always sharp. A freeze can also hurt a crowded population more, if there is less food for each animal.</p></main>
}
