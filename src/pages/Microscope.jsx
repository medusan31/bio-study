import { memo, useRef, useState } from 'react'
import { FlipQuiz, LabQuestions } from '../parts/Lab.jsx'
import { Choice, Slider } from './Sims.jsx'

// Positions are in slide units, and the view is 300 units wide on 4x.
const random = r => () => (r = (r * 16807 + 11) % 2147483647) / 2147483647
const CELLS = (() => {
  const R = random(7), out = []
  for (let j = -15; j < 15; j++) for (let i = -9; i < 9; i++) {
    const x = i * 16 + (j % 2) * 8, y = j * 6, a = () => (R() - .5) * 1.4
    out.push([`M${x + .7 + a()} ${y + .4}L${x + 15 + a()} ${y + .4}L${x + 15.8} ${y + 3}L${x + 15 + a()} ${y + 5.7}L${x + .7 + a()} ${y + 5.7}L${x} ${y + 3}Z`, x + 4 + R() * 8, y + 2 + R() * 2, R() * 180])
  }
  return out
})()
const Skin = memo(() => <g>{CELLS.map(([d, x, y, t], i) => <g key={i}><path d={d} fill="#cfe8b8" stroke="#4c7f3c" strokeWidth=".45" strokeLinejoin="round" /><ellipse cx={x} cy={y} rx="1.15" ry=".85" fill="#d6337a" transform={`rotate(${t} ${x} ${y})`} /><circle cx={x + .25} cy={y - .1} r=".28" fill="#8d1450" /></g>)}</g>)
// Paper threads crossing the ink, which only show up on higher power.
const THREADS = (() => { const R = random(31); return Array.from({ length: 1500 }, () => { const x = R() * 640 - 320, y = R() * 540 - 270, a = R() * 6.3, l = 5 + R() * 9; return `M${x} ${y}q${Math.cos(a) * l + R() * 3} ${Math.sin(a) * l} ${Math.cos(a) * l * 2} ${Math.sin(a) * l * 2 + R() * 3}` }).join('') })()
const E = 'M-38 0H38A38 38 0 1 0 27 27'
const Ink = memo(({ plain }) => <g fill="none"><path d={E} stroke="#1d2b3a" strokeWidth="17" />{!plain && <path d={THREADS} stroke="#b9ad8c" strokeWidth=".45" opacity=".5" />}</g>)

/** What can be on the slide, the spot to center, and what to look for at the end. */
export const SPECIMENS = {
  e: { name: 'Letter e', on: [0, 0], w: 60, h: 60, target: 'the bar of the e', end: 'You did it. You can see the paper\'s threads through the ink of the letter.' },
  onion: { name: 'Onion skin', on: [8, 3], w: 144, h: 90, target: 'the circled cell', end: 'You did it. You can see the cell walls and a pink-stained nucleus.' },
}
export const SCALE = { 4: 1, 10: 2.5, 40: 10 }
export const OPPOSITE = { right: 'left', left: 'right', up: 'down', down: 'up' }
const WORD = { right: 'to the right', left: 'to the left', up: 'away from you', down: 'toward you' }, TURN = { right: 0, down: 90, left: 180, up: 270 }
const Arrow = ({ to }) => <g transform={`rotate(${TURN[to]})`}><path d="M100 0h32M120 -14l16 14l-16 14" fill="none" stroke="#fff" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" /><path d="M100 0h32M120 -14l16 14l-16 14" fill="none" stroke="#c2185b" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /></g>

const Q = .36
/** The slide as it really is, next to the turned-around image in the eyepiece. `x` and `y` say how far the target is from the middle of the lens. */
export function TwoViews({ spec, x, y, k = 1, blur = 0, glow = 1, moved, label }) {
  const S = SPECIMENS[spec], [tx, ty] = S.on, seen = Math.max(4, 150 / k * Q), away = OPPOSITE[moved]
  return <div className="views">
    <figure><svg viewBox="-160 -160 320 320" className="view" role="img" aria-label={`The slide on the stage, seen from above. ${moved ? `It moved ${WORD[moved]}.` : ''}`}>
      <defs><clipPath id="stage"><rect x="-154" y="-154" width="308" height="308" rx="14" /></clipPath></defs>
      <rect x="-158" y="-158" width="316" height="316" rx="18" fill="#0b120e" /><g clipPath="url(#stage)"><rect x="-154" y="-154" width="308" height="308" fill="#39443f" /><circle r="66" fill="#59655f" /><circle r="58" fill="#fdf6d2" />
        <path d="M-150 -132H150" stroke="#8f9b95" strokeWidth="12" /><path d={Array.from({ length: 25 }, (_, i) => `M${i * 12 - 144} -138v${i % 5 ? 6 : 11}`).join('')} stroke="#1d2521" strokeWidth="1.5" />
        <g transform={`translate(${x * Q} ${y * Q})`}><path d="M-124 -62H124V-20H112V-50H-112V-20H-124Z M-8 -140H8V-56H-8Z" fill="#aab4af" stroke="#1d2521" strokeWidth="1.5" />
          <rect x="-110" y="-48" width="220" height="96" rx="3" fill="#e6f3f7" opacity=".86" stroke="#6f8b96" /><rect x="-108" y="-46" width="34" height="92" fill="#fff" opacity=".8" /><rect x="-58" y="-38" width="116" height="76" fill="#fff" opacity=".45" stroke="#8fb0bc" />
          <g transform={`scale(${Q}) translate(${-tx} ${-ty})`}>{spec === 'e' ? <Ink plain /> : <><rect x="-144" y="-90" width="288" height="180" rx="8" fill="#cfe8b8" stroke="#4c7f3c" strokeWidth="3" /><circle cx={tx} cy={ty} r="12.5" fill="none" stroke="#14252c" strokeWidth="5" /></>}</g></g>
        <circle r={seen} fill="none" stroke="#c2185b" strokeWidth="3" strokeDasharray="7 5" /></g>{moved && <Arrow to={moved} />}</svg><figcaption><b>The slide on the stage</b>The dashed circle is what the lens sees.</figcaption></figure>
    <figure><svg viewBox="-160 -160 320 320" className="view" role="img" aria-label={label || `The image in the eyepiece, turned around. ${away ? `It moved ${away}.` : ''}`}><defs><clipPath id="field"><circle r="150" /></clipPath></defs><circle r="158" fill="#0b120e" />
      <g clipPath="url(#field)"><rect x="-150" y="-150" width="300" height="300" fill="#f3f7df" /><g style={{ filter: blur >= .7 ? `blur(${blur}px)` : 'none' }}><g className="seen" transform={`scale(${-k}) translate(${x - tx} ${y - ty})`}>{spec === 'e' ? <Ink /> : <><Skin /><circle cx={tx} cy={ty} r="12.5" fill="none" stroke="#14252c" strokeWidth="2.5" vectorEffect="non-scaling-stroke" /></>}</g></g><circle r="150" fill="#0b120e" opacity={1 - glow} /></g>{away && <Arrow to={away} />}</svg><figcaption><b>The view in the eyepiece</b>It is upside down and backward.</figcaption></figure></div>
}
export const Moved = ({ to }) => <p className="moved" role="status">{to ? <>You moved the slide <b>{WORD[to]}</b>. The image moved <b>{OPPOSITE[to]}</b>.</> : 'Turn a stage knob and compare the two views.'}</p>

/** A knob to turn by dragging around it, with a button for each direction. */
export function Knob({ legend, note, big, less, more, onTurn }) {
  const [angle, setAngle] = useState(0), hold = useRef(null), turn = (n, a = n * 24) => { setAngle(v => v + a); onTurn(n) }
  const at = e => { const r = e.currentTarget.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI }
  const move = e => {
    if (!hold.current) return
    const now = at(e), d = ((now - hold.current.at + 540) % 360) - 180, sum = hold.current.sum + d, n = Math.trunc(sum / 24)
    hold.current = { at: now, sum: sum - n * 24 }; setAngle(v => v + d); if (n) onTurn(n)
  }
  const drop = () => { hold.current = null }
  return <fieldset className="knob"><legend>{legend}</legend>{note && <small>{note}</small>}<div className="bins big"><button onClick={() => turn(-1)}>{less}</button>
    <svg className={big ? 'dial big' : 'dial'} viewBox="-50 -50 100 100" aria-hidden="true" onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); hold.current = { at: at(e), sum: 0 } }} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop}><g transform={`rotate(${angle})`}><circle r="44" fill="#26302b" stroke="#8f9b95" strokeWidth="3" /><path d={Array.from({ length: 24 }, (_, i) => `M${Math.cos(i * Math.PI / 12) * 36} ${Math.sin(i * Math.PI / 12) * 36}L${Math.cos(i * Math.PI / 12) * 43} ${Math.sin(i * Math.PI / 12) * 43}`).join('')} stroke="#8f9b95" strokeWidth="3" /><circle r="26" fill="#3c4943" /><path d="M0 -10V-32" stroke="#ff9cc2" strokeWidth="6" strokeLinecap="round" /></g></svg>
    <button onClick={() => turn(1)}>{more}</button></div></fieldset>
}
/** The two knobs of a mechanical stage. `move` gets 1 or -1 for each direction. */
export const StageKnobs = ({ move }) => <><Knob legend="Stage knob: side to side" less="← Slide left" more="Slide right →" onTurn={n => move(n, 0)} /><Knob legend="Stage knob: forward and back" less="↑ Slide away" more="Slide closer ↓" onTurn={n => move(0, n)} /></>
export const heading = (dx, dy) => dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up'
const keep = (v, most) => Math.max(-most, Math.min(most, v))

/** A small version without focusing, for the study guide. */
export function FlipDemo() {
  const start = { x: 0, y: 0, moved: '' }, [spec, setSpec] = useState('e'), [s, set] = useState(start)
  const move = (dx, dy) => set(s => ({ x: keep(s.x + dx * 12, 120), y: keep(s.y + dy * 12, 100), moved: heading(dx, dy) }))
  return <div className="act flip-demo"><h4 className="act-title">Try it: move the slide</h4><TwoViews spec={spec} {...s} /><Moved to={s.moved} /><div className="knobs"><StageKnobs move={move} /></div>
    <div className="btns"><button className="btn alt" onClick={() => { setSpec(spec === 'e' ? 'onion' : 'e'); set(start) }}>Use the {spec === 'e' ? 'onion skin' : 'letter e'}</button><button className="btn alt" onClick={() => set(start)}>Put it back</button></div></div>
}

const BEST = { 4: 62, 10: 63.2, 40: 64 }, START = { spec: 'e', obj: 4, focus: 18, x: 62, y: -38, light: 3, note: '', moved: '' }
// Kept while the tab is open, so a student who leaves to review the guide comes back to the same view.
let scope = null
const focusing = (s, d) => ({ ...s, focus: Math.max(0, Math.min(100, s.focus + d)), note: '', moved: '' })

export default function Microscope() {
  const [s, set] = useState(scope || START); scope = s
  const S = SPECIMENS[s.spec], off = Math.abs(s.focus - BEST[s.obj]), blur = Math.min(14, off * { 4: .5, 10: 1, 40: 2 }[s.obj]), sharp = blur < .7, near = off < 6
  const centered = Math.hypot(s.x, s.y) < 5, k = SCALE[s.obj], power = s.obj * 10
  const visible = Math.abs(s.x) < S.w + 150 / k && Math.abs(s.y) < S.h + 150 / k
  const glow = Math.min(1, ({ 4: 1.15, 10: .8, 40: .6 }[s.obj]) * (.35 + s.light * .22)), dark = glow < .65
  const coarse = n => set(s => s.obj === 4 ? focusing(s, n * 6)
    : s.obj === 40 && n > 0 ? { ...s, focus: 100, moved: '', note: 'The lens hit the slide. On a real microscope, that can scratch the lens or crack the slide. Use only the fine knob on 10× and 40×.' }
      : { ...focusing(s, n * 6), note: 'Careful: on 10× and 40×, use only the fine knob. The coarse knob can push the lens into the slide.' })
  const fine = n => set(s => focusing(s, n * .4))
  const move = (dx, dy) => set(s => { const m = 12 / SCALE[s.obj]; return { ...s, x: keep(s.x + dx * m, 170), y: keep(s.y + dy * m, 120), note: '', moved: heading(dx, dy) } })
  const tip = s.note || (s.obj === 4 ? (!near ? 'Turn the coarse knob until you can see something.' : !sharp ? 'Almost. Use the fine knob to sharpen the image.' : !centered ? `Sharp! Now turn the stage knobs until ${S.target} is in the center.` : 'Centered and sharp. Switch to 10×.')
    : !visible ? 'You lost the specimen because it wasn\'t centered. Go back to 4× and center it.' : !sharp ? 'Use the fine knob to sharpen the image.' : dark ? 'The view is dim. Open the diaphragm to let in more light.' : s.obj === 10 ? (centered ? 'Sharp and centered. Switch to 40×.' : `Use the stage knobs to center ${S.target} before you go to 40×.`) : S.end)
  const done = s.obj === 40 && visible && sharp && !dark
  const step = s.obj === 4 ? (!near ? 1 : !sharp ? 2 : !centered ? 3 : 4) : !visible ? 3 : s.obj === 10 && !(sharp && !dark && centered) ? 4 : 5
  return <main className="w"><h1>Microscope practice</h1>
    <div className="btns scope-help"><a className="btn" href="#microscope-parts">Review the parts</a><a className="btn" href="#microscope-steps">Review the steps</a></div>
    <div className="sim scope-sim"><div><div className="step" role="status"><b>{done ? 'Finished!' : `Step ${step} of 5`}</b><p className="finding">{tip}</p></div>
      <TwoViews spec={s.spec} x={s.x} y={s.y} k={k} blur={blur} glow={glow} moved={s.moved} label={`${S.name} at ${power} times, turned around. ${tip}`} /><Moved to={s.moved} /></div>
      <div className="controls"><Choice legend="Objective lens" value={s.obj} onChange={obj => set({ ...s, obj, note: '', moved: '' })} options={[[4, '4×'], [10, '10×'], [40, '40×']]} /><p className="total">10× eyepiece × {s.obj}× objective = <b>{power}× total</b></p>
        <Knob big legend="Coarse knob" note="Big focus changes, on 4× only" less="Turn back" more="Turn forward" onTurn={coarse} /><Knob legend="Fine knob" note="Small changes to sharpen the image" less="Turn back" more="Turn forward" onTurn={fine} />
        <StageKnobs move={move} />
        <Slider label="Diaphragm opening" min="1" max="5" step="1" value={s.light} show={`${s.light} of 5`} onChange={light => set({ ...s, light, note: '', moved: '' })} />
        <Choice legend="What's on the slide" value={s.spec} onChange={spec => set({ ...START, spec })} options={Object.entries(SPECIMENS).map(([id, x]) => [id, x.name])} />
        <button className="btn alt" onClick={() => set({ ...START, spec: s.spec })}>Start over</button></div></div>
    <section className="try"><h2>How the knobs work</h2><p>You can drag around a knob to turn it, or use the buttons beside it. The two <b>stage knobs</b> belong to the mechanical stage. They slide the specimen a little at a time, so you don't push it with your fingers.</p>
      <p>Everything in the eyepiece is turned around. <b>Move the slide right, and the image moves left.</b> To center something, move the slide the same way the specimen is off-center: if it's too far to the left in your view, move the slide left.</p>
      <div className="btns"><a className="btn alt" href="#microscope-stage">Read more about the knobs</a><a className="btn alt" href="#lab">Lab equipment and safety</a></div></section>
    <section className="les"><h2>Practice the flipped view</h2><FlipQuiz /><LabQuestions set="view" /></section></main>
}
