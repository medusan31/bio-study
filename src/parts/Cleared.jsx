import { useEffect, useState } from 'react'
import { skill } from '../data.js'
import { CLEARED, local, useStore } from '../store.jsx'

const Tick = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5.5 5.5L20 7" /></svg>
const STAY = 2700, SLIDE = 450

/** A note at the top of the screen when a weak spot is cleared. It stays for a moment, then slides off. */
export function ClearedNote() {
  const { cleared, clearedShown } = useStore(), id = cleared[0], [going, setGoing] = useState(false)
  useEffect(() => {
    if (!id) return
    setGoing(false)
    const a = setTimeout(() => setGoing(true), STAY), b = setTimeout(clearedShown, STAY + SLIDE)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [cleared, id, clearedShown])
  return <div className="cleared-note" role="status">{id && <div key={cleared.length} className={going ? 'going' : ''}><Tick /><span><b>Weak spot cleared</b><s>{skill[id].name}</s></span></div>}</div>
}

/** Weak spots that were cleared since this list was last open. They show as cleared, then slide away. `weak` is what is still weak. */
export function useJustCleared(weak) {
  const [ids, setIds] = useState(() => local.get(CLEARED, []).filter(id => skill[id] && !weak.some(s => s.id === id))), [going, setGoing] = useState(false)
  useEffect(() => {
    local.set(CLEARED, null)
    if (!ids.length) return
    const a = setTimeout(() => setGoing(true), STAY), b = setTimeout(() => setIds([]), STAY + SLIDE)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [])
  return { any: ids.length > 0, rows: ids.map(id => <li key={id} className={'just' + (going ? ' going' : '')}><Tick /><s>{skill[id].name}</s> Cleared</li>) }
}
