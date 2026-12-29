import { CalculatorButton } from '../parts/Calculator.jsx'
import { memo, useMemo, useState } from 'react'
import { Lines } from '../parts/Chart.jsx'
import { boxClick } from '../parts/Text.jsx'
import Elements from '../parts/Elements.jsx'
import { Builder, MacroChart, QuickQuestions } from '../parts/Macro.jsx'

export const Slider = ({ label, value, show, ...p }) => <label className="slide"><span>{label}<b>{show ?? value}</b></span><input type="range" value={value} {...p} onChange={e => p.onChange(+e.target.value)} /></label>
// The heading opens and closes by itself. Clicking the answer closes it too.
export const Ask = ({ q, children }) => <details className="box" onClick={e => { if (!e.target.closest('summary') && boxClick(e)) e.currentTarget.open = false }}><summary>{q}</summary><p>{children}</p></details>
export const Choice = ({ legend, value, options, onChange }) => <fieldset><legend>{legend}</legend><div className="bins big">{options.map(([k, t]) => <button key={k} aria-pressed={value === k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>{t}</button>)}</div></fieldset>

export const SIMS = [
  ['sim-macromolecules', 'Macromolecules', 'Join building blocks and watch the bonds form.'],
  ['sim-population', 'Population growth', 'Change the growth rate, the limits and the disasters.'],
  ['sim-species', 'Species interactions', 'Put two species together, then add a disease or a freeze.'],
  ['sim-pyramid', 'Energy pyramid', 'Follow energy up a food chain and practice the math.'],
  ['sim-microscope', 'Virtual microscope', 'Find, focus and center onion cells from 4× to 40×.'],
  ['sim-elements', 'Periodic table', 'See the rings and valence electrons of any element.'],
]

export function growth({ n, r, k, event }, gens = 50, at = 25) {
  const free = [[0, n]], real = [[0, n]]
  let a = n, b = n, K = k
  for (let g = 1; g <= gens; g++) {
    if (g === at && event === 'loss') K = k / 2
    a *= 1 + r
    b = K * b * (1 + r) / (K + r * b) // grows by r when small, and levels off at K from above or below
    if (g === at && event === 'storm') b *= .3
    free.push([g, a]); real.push([g, b])
  }
  return { free, real, K }
}

export function Population() {
  const [s, set] = useState({ n: 20, r: .3, k: 500, event: 'none' }), up = k => v => set({ ...s, [k]: v })
  const { free, real, K } = useMemo(() => growth(s), [s]), top = Math.ceil(Math.max(s.k, s.n) * 1.3 / 100) * 100
  const cut = free.findIndex(p => p[1] > top), shown = cut < 0 ? free : [...free.slice(0, cut), [free[cut - 1][0] + (top - free[cut - 1][1]) / (free[cut][1] - free[cut - 1][1]), top]]
  const level = real.findIndex(p => Math.abs(p[1] - s.k) <= s.k * .03), end = Math.round(real.at(-1)[1])
  const story = s.event === 'none' ? (level === 0 ? 'The population starts at about the carrying capacity and stays there.' : level > 0 ? `The population gets within 3% of the carrying capacity by generation ${level}, then levels off.` : `After 50 generations there are ${end.toLocaleString()} individuals, still ${end > s.k ? 'above' : 'short of'} the carrying capacity.`)
    : s.event === 'storm' ? `The storm in generation 25 kills 70% of the population, whatever its size. By generation 50 there are ${end.toLocaleString()} individuals.`
      : `Habitat loss in generation 25 cuts the carrying capacity from ${s.k.toLocaleString()} to ${K.toLocaleString()}. By generation 50 there are ${end.toLocaleString()} individuals.`
  return <main className="w"><h1>Population growth</h1><p className="lead">See how the same species grows with limits and without them.</p>
    <div className="helpers"><CalculatorButton /></div>
    <div className="sim"><div><Lines x="Generation" y="Individuals" max={top} height={360} mark={{ y: s.k, name: `Carrying capacity${s.event === 'loss' ? ' at the start' : ''}: ${s.k.toLocaleString()}` }} series={[{ name: 'With limits (logistic)', pts: real }, { name: 'Without limits (exponential)', pts: shown, dash: 1 }]} label={story} /><p className="finding" role="status">{story}</p></div>
      <div className="controls"><Slider label="Starting population" min="2" max="1000" step="2" value={s.n} onChange={up('n')} />
        <Slider label="Growth rate each generation" min="0.05" max="1" step="0.05" value={s.r} show={Math.round(s.r * 100) + '%'} onChange={up('r')} />
        <Slider label="Carrying capacity" min="100" max="1000" step="50" value={s.k} onChange={up('k')} />
        <Choice legend="What happens in generation 25?" value={s.event} onChange={up('event')} options={[['none', 'Nothing'], ['storm', 'Severe storm'], ['loss', 'Habitat loss']]} /></div></div>
    <section className="try"><h2>Try these</h2>
      <Ask q="Double the growth rate. Does the population level off at a higher number?">No. It gets there sooner, but it levels off at the same place. The environment sets the carrying capacity, not the growth rate.</Ask>
      <Ask q="Start with more individuals than the carrying capacity. What happens, and why?">The population falls to the carrying capacity. There aren't enough resources for everyone, so deaths are higher than births.</Ask>
      <Ask q="Compare the storm with the habitat loss. Why does the population recover from only one?">The storm kills many individuals but leaves the resources in place, so the population grows back. Habitat loss lowers the carrying capacity itself, so the population settles at a smaller size.</Ask>
      <Ask q="Which event is density-independent?">The storm. It kills the same share of the population whether it is crowded or not.</Ask></section>
    <p className="hint">This is a simple model. Real populations usually rise and fall around the carrying capacity.</p>
    <p><a className="btn alt" href="#sim-species">Now try it with two species</a></p></main>
}

const LEVELS = [['Grass', 'Producers'], ['Grasshoppers', 'Primary consumers'], ['Frogs', 'Secondary consumers'], ['Hawks', 'Tertiary consumers']]
const CONVERT = [['J', 'kJ', 'Divide by 1,000', '5,000 J = 5 kJ'], ['kJ', 'MJ', 'Divide by 1,000', '2,500 kJ = 2.5 MJ'], ['J', 'MJ', 'Divide by 1,000,000', '3,000,000 J = 3 MJ'], ['MJ', 'kJ', 'Multiply by 1,000', '4 MJ = 4,000 kJ'], ['kJ', 'J', 'Multiply by 1,000', '0.6 kJ = 600 J'], ['MJ', 'J', 'Multiply by 1,000,000', '0.2 MJ = 200,000 J']]

const Convert = () => <section className="try"><h2>Convert energy units</h2><p>1 MJ (megajoule) = 1,000 kJ (kilojoules) = 1,000,000 J (joules). Divide to change to a larger unit, and multiply to change to a smaller one.</p>
  <table className="stack"><thead><tr><th scope="col">Change</th><th scope="col">What to do</th><th scope="col">Example</th></tr></thead><tbody>{CONVERT.map(([a, b, how, ex]) => <tr key={a + b}><td><b>{a} to {b}</b></td><td data-l="What to do">{how}</td><td data-l="Example">{ex}</td></tr>)}</tbody></table></section>

const UNITS = { J: 1, kJ: 1e3, MJ: 1e6 }
const fmt = x => x >= .001 ? x.toLocaleString('en-US', { maximumSignificantDigits: 6 }) : x.toExponential(2)

export function makeProblem(random = Math.random) {
  const pick = a => a[Math.floor(random() * a.length)], levels = ['producers', 'primary consumers', 'secondary consumers', 'tertiary consumers']
  const from = pick([0, 0, 1, 3, 2]), steps = pick([1, 2, 3].filter(n => from >= 2 ? from - n >= 0 : from + n <= 3)), to = from >= 2 ? from - steps : from + steps
  const given = pick(['kJ', 'MJ', 'J']), want = pick(['kJ', 'J', 'MJ']), amount = pick([2, 3, 4, 5, 6, 8]) * pick(from >= 2 ? [1, 10] : [100, 1000])
  const answer = amount * 10 ** (from - to) * UNITS[given] / UNITS[want]
  if (answer < .01 || answer > 5e6) return makeProblem(random)
  return { text: `The ${levels[from]} in an ecosystem hold ${amount.toLocaleString()} ${given} of energy. About how many ${want} ${from < to ? 'reach' : 'were in'} the ${levels[to]}? Use the 10% rule.`, answer, want, given, amount, steps, up: from < to, middle: amount * 10 ** (from - to) }
}

function Practice() {
  const [p, setP] = useState(() => makeProblem()), [v, setV] = useState(''), [done, setDone] = useState(false), [n, setN] = useState([0, 0])
  const x = Number(v.replace(/[,\s]/g, '').replace(new RegExp(p.want + '$', 'i'), '')), ok = v.trim() !== '' && Math.abs(x - p.answer) <= p.answer * .001
  const check = () => { if (!v.trim() || done) return; setDone(true); setN([n[0] + (ok ? 1 : 0), n[1] + 1]) }
  return <section className="act"><h2 className="act-title">Practice the math{n[1] > 0 && <span className="done">{n[0]} of {n[1]} correct</span>}</h2><p>{p.text}</p>
    <label className="typed">Your answer in {p.want}<input inputMode="decimal" value={v} disabled={done} onChange={e => setV(e.target.value)} onKeyDown={e => e.key === 'Enter' && check()} autoComplete="off" /></label>
    {done && <div className={'ch ' + (ok ? 'ok' : 'no')} role="status"><b>{ok ? 'Correct' : `Not quite. The answer is ${fmt(p.answer)} ${p.want}.`}</b><p>{p.up ? 'Going up' : 'Going back down'} {p.steps} level{p.steps > 1 ? 's' : ''} means you {p.up ? 'divide' : 'multiply'} by 10 {p.steps > 1 ? `${p.steps} times` : 'once'}: {fmt(p.amount)} {p.given} becomes {fmt(p.middle)} {p.given}.{p.given !== p.want && ` Then change the units: ${fmt(p.middle)} ${p.given} is ${fmt(p.answer)} ${p.want}.`} Remember that 1 MJ = 1,000 kJ and 1 kJ = 1,000 J.</p></div>}
    <div className="btns">{done ? <button className="btn" onClick={() => { setP(makeProblem()); setV(''); setDone(false) }}>New problem</button> : <button className="btn" disabled={!v.trim()} onClick={check}>Check</button>}<span className="helpers"><CalculatorButton /></span></div></section>
}

export function Pyramid() {
  const [e, setE] = useState(5), [pct, setPct] = useState(10), [unit, setUnit] = useState('kJ'), [real, setReal] = useState(false)
  const base = Math.round(10 ** e / 10 ** Math.floor(e)) * 10 ** Math.floor(e), amount = LEVELS.map((_, i) => base * (pct / 100) ** i * 1e3 / UNITS[unit])
  return <main className="w"><h1>Energy pyramid</h1><p className="lead">On average, about 10% of the energy at one level reaches the next. Most of the rest is used to stay alive or given off as heat.</p>
    <div className="sim"><div><div className="pyr">{LEVELS.map(([who, role], i) => <div key={who}><div className="pbar"><i style={{ width: `${real ? 100 * (pct / 100) ** i : 100 - i * 24}%` }} /></div><p><b>{who}</b> {role}<strong>{fmt(amount[i])} {unit}</strong></p></div>).reverse()}</div>
      <p className="finding" role="status">{real ? 'At true scale, the top levels almost disappear. That is why there are far fewer hawks than grasshoppers.' : `Only ${fmt((pct / 100) ** 3 * 100)}% of the producers' energy reaches the hawks.`}</p></div>
      <div className="controls"><Slider label="Energy in the producers" min="3" max="6" step="0.05" value={e} show={`${fmt(base)} kJ`} onChange={setE} /><Slider label="Energy passed to the next level" min="5" max="20" step="1" value={pct} show={pct + '%'} onChange={setPct} />
        <Choice legend="Show energy in" value={unit} onChange={setUnit} options={[['J', 'J'], ['kJ', 'kJ'], ['MJ', 'MJ']]} /><Choice legend="Bar widths" value={real} onChange={setReal} options={[[false, 'Easy to read'], [true, 'True scale']]} /></div></div>
    <Convert />
    <Practice />
    <section className="try"><h2>Think about it</h2><Ask q="Why are there rarely more than four or five levels?">So little energy is left at the top that another level couldn't get enough to survive.</Ask><Ask q="Why can one hectare feed more people with grain than with beef?">Eating grain makes people primary consumers. Feeding the grain to cattle first adds a level, and most of its energy is lost there.</Ask></section></main>
}

// Microscope: positions are in slide units, and the view is 300 units wide on 4x.
const CELLS = (() => {
  let r = 7
  const R = () => (r = (r * 16807 + 11) % 2147483647) / 2147483647, out = []
  for (let j = -15; j < 15; j++) for (let i = -9; i < 9; i++) {
    const x = i * 16 + (j % 2) * 8, y = j * 6, a = () => (R() - .5) * 1.4
    out.push([`M${x + .7 + a()} ${y + .4}L${x + 15 + a()} ${y + .4}L${x + 15.8} ${y + 3}L${x + 15 + a()} ${y + 5.7}L${x + .7 + a()} ${y + 5.7}L${x} ${y + 3}Z`, x + 4 + R() * 8, y + 2 + R() * 2, R() * 180])
  }
  return out
})()
const Skin = memo(() => <g>{CELLS.map(([d, x, y, t], i) => <g key={i}><path d={d} fill="#cfe8b8" stroke="#4c7f3c" strokeWidth=".45" strokeLinejoin="round" /><ellipse cx={x} cy={y} rx="1.15" ry=".85" fill="#d6337a" transform={`rotate(${t} ${x} ${y})`} /><circle cx={x + .25} cy={y - .1} r=".28" fill="#8d1450" /></g>)}</g>)
const SCALE = { 4: 1, 10: 2.5, 40: 10 }, BEST = { 4: 62, 10: 63.2, 40: 64 }

// Kept while the tab is open, so a student who leaves to review the guide comes back to the same view.
let scope = null

export function Microscope() {
  const init = { obj: 4, focus: 18, x: 62, y: -38, light: 3, note: '', hit: false }
  const [s, set] = useState(scope || init); scope = s
  const off = Math.abs(s.focus - BEST[s.obj]), blur = Math.min(14, off * { 4: .5, 10: 1, 40: 2 }[s.obj]), sharp = blur < .7, near = off < 6
  const reach = Math.hypot(s.x, s.y), centered = reach < 5, k = SCALE[s.obj], power = s.obj * 10
  const visible = Math.abs(s.x) < 144 + 150 / k && Math.abs(s.y) < 90 + 150 / k
  const glow = Math.min(1, ({ 4: 1.15, 10: .8, 40: .6 }[s.obj]) * (.35 + s.light * .22)), dark = glow < .65
  const coarse = d => {
    if (s.obj === 4) return set({ ...s, focus: Math.max(0, Math.min(100, s.focus + d)), note: '' })
    if (s.obj === 40 && d > 0) return set({ ...s, focus: 100, hit: true, note: 'The lens hit the slide. On a real microscope, that can scratch the lens or crack the slide. Use only the fine knob on 10× and 40×.' })
    set({ ...s, focus: Math.max(0, Math.min(100, s.focus + d)), note: 'Careful: on 10× and 40×, use only the fine knob. The coarse knob can push the lens into the slide.' })
  }
  const fine = d => set({ ...s, focus: Math.max(0, Math.min(100, s.focus + d)), note: '' })
  const move = (dx, dy) => { const m = 12 / k; set({ ...s, x: Math.max(-170, Math.min(170, s.x + dx * m)), y: Math.max(-120, Math.min(120, s.y + dy * m)), note: '' }) }
  const lens = obj => { set({ ...s, obj, note: '', hit: false }) }
  const tip = s.note || (s.obj === 4 ? (!near ? 'Turn the coarse knob until you can see something.' : !sharp ? 'Almost. Use the fine knob to sharpen the image.' : !centered ? 'Sharp! Now move the image until the circled cell is in the center.' : 'Centered and sharp. Switch to 10×.')
    : !visible ? 'You lost the specimen because it wasn\'t centered. Go back to 4× and center it.' : !sharp ? 'Use the fine knob to sharpen the image.' : dark ? 'The view is dim. Open the diaphragm to let in more light.' : s.obj === 10 ? (centered ? 'Sharp and centered. Switch to 40×.' : 'Center the circled cell before you go to 40×.') : 'You did it. You can see the cell walls and a pink-stained nucleus.')
  const done = s.obj === 40 && visible && sharp && !dark
  const step = s.obj === 4 ? (!near ? 1 : !sharp ? 2 : !centered ? 3 : 4) : !visible ? 3 : s.obj === 10 && !(sharp && !dark && centered) ? 4 : 5
  return <main className="w"><h1>Virtual microscope</h1>
    <div className="btns scope-help"><a className="btn" href="#microscope-parts">Review the parts</a><a className="btn" href="#microscope-steps">Review the steps</a></div>
    <div className="sim scope-sim"><div><div className="step" role="status"><b>{done ? 'Finished!' : `Step ${step} of 5`}</b><p className="finding">{tip}</p></div><svg viewBox="-160 -160 320 320" className="view" role="img" aria-label={`Onion cells at ${power} times. ${tip}`}><defs><clipPath id="field"><circle r="150" /></clipPath></defs><circle r="158" fill="#0b120e" /><g clipPath="url(#field)"><rect x="-150" y="-150" width="300" height="300" fill="#f3f7df" /><g style={{ filter: blur >= .7 ? `blur(${blur}px)` : 'none' }}><g transform={`scale(${k}) translate(${s.x - 8} ${s.y - 3})`}><Skin /><circle cx="8" cy="3" r="12.5" fill="none" stroke="#14252c" strokeWidth="2.5" vectorEffect="non-scaling-stroke" /></g></g><circle r="150" fill="#0b120e" opacity={1 - glow} /></g></svg></div>
      <div className="controls"><Choice legend="Objective lens" value={s.obj} onChange={lens} options={[[4, '4×'], [10, '10×'], [40, '40×']]} /><p className="total">10× eyepiece × {s.obj}× objective = <b>{power}× total</b></p>
        <fieldset><legend>Coarse knob</legend><div className="bins big"><button onClick={() => coarse(-6)}>Turn back</button><button onClick={() => coarse(6)}>Turn forward</button></div></fieldset>
        <fieldset><legend>Fine knob</legend><div className="bins big"><button onClick={() => fine(-.4)}>Turn back</button><button onClick={() => fine(.4)}>Turn forward</button></div></fieldset>
        <fieldset><legend>Move the image</legend><div className="pad"><button aria-label="Up" onClick={() => move(0, -1)}>↑</button><button aria-label="Left" onClick={() => move(-1, 0)}>←</button><button aria-label="Right" onClick={() => move(1, 0)}>→</button><button aria-label="Down" onClick={() => move(0, 1)}>↓</button></div></fieldset>
        <Slider label="Diaphragm opening" min="1" max="5" step="1" value={s.light} show={`${s.light} of 5`} onChange={light => set({ ...s, light, note: '' })} />
        <button className="btn alt" onClick={() => set(init)}>Start over</button></div></div>
  </main>
}

export function PeriodicTable() {
  return <main className="w"><h1>Periodic table</h1><p className="lead">Choose an element. Its row gives its rings, and the Roman numeral above it gives its valence electrons.</p><Elements />
    <p><a className="btn alt" href="#chapter-2-1">Read about it in the study guide</a></p></main>
}

export function Macromolecules() {
  return <main className="w"><h1>Macromolecules</h1><p className="lead">See what the four large molecules of life are made of. Joining pieces releases water (dehydration synthesis). Breaking them apart uses water (hydrolysis).</p>
    <Builder /><section><h2 className="band">The four types at a glance</h2><MacroChart /></section>
    <QuickQuestions ids={['macro-7', 'macro-9', 'macro-10', 'macro-8', 'macro-14']} />
    <p><a className="btn alt" href="#chapter-2-3">Read about it in the study guide</a></p></main>
}

export default function Sims() {
  return <main className="w"><h1>Simulators</h1><p className="lead">Change something, watch what happens, then explain why.</p><div className="rows">{SIMS.map(([h, t, d]) => <a key={h} href={'#' + h}><h2>{t}</h2><p>{d}</p></a>)}</div></main>
}
