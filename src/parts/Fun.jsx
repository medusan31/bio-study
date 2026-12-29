import { useState } from 'react'
import { GAMES, local } from '../store.jsx'

// The small rewards the games share: sounds, a burst of confetti and a sound switch.
const saved = () => local.get(GAMES, {}) || {}
const NOTES = { good: [[660, 0], [880, .07]], bad: [[196, 0]], up: [[523, 0], [659, .08], [784, .16]], win: [[523, 0], [659, .1], [784, .2], [1047, .32]] }
let audio
/** Plays a short sound if the student turned sound on. A browser that blocks it just stays silent. */
export function play(name) {
  if (!saved().sound) return
  try {
    audio ??= new AudioContext(); if (audio.state === 'suspended') audio.resume()
    for (const [hz, at] of NOTES[name]) {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at
      o.type = name === 'bad' ? 'sine' : 'triangle'; o.frequency.value = hz; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.13, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + .24)
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .26)
    }
  } catch { /* no sound here */ }
}

export function Sound() {
  const [on, set] = useState(() => !!saved().sound)
  return <button className="link sound" aria-pressed={on} onClick={() => { local.set(GAMES, { ...saved(), sound: !on }); set(!on); play('good') }}>Sound: {on ? 'on' : 'off'}</button>
}

const COLORS = ['#f472a6', '#ffd166', '#5cc98a', '#6cb8e6', '#b691f0']
/** Confetti that flies out once from the middle of whatever holds it. */
export const Burst = ({ n = 26 }) => <span className="burst" aria-hidden="true">{Array.from({ length: n }, (_, i) => {
  const a = i / n * 6.283 + (i % 3) * .2, r = 70 + (i * 47) % 90
  return <i key={i} style={{ '--x': `${Math.cos(a) * r * 1.5}px`, '--y': `${Math.sin(a) * r - 40}px`, '--r': `${(i * 97) % 540 - 270}deg`, background: COLORS[i % 5], animationDelay: `${(i % 4) * 25}ms` }} />
})}</span>
