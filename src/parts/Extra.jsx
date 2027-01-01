import { useState } from 'react'
import { isExtra } from '../data.js'
import { local } from '../store.jsx'

const KEY = 'biology-extra-words'
/** Whether the student wants words that aren't on the class list. The same choice is used for vocab and crosswords. */
export const readExtra = () => local.get(KEY, false) === true
export const useExtra = () => { const [on, set] = useState(readExtra); return [on, v => { local.set(KEY, v); set(v) }] }

/** `words` is everything that could be shown, to count how many are extra. */
export function ExtraToggle({ words, on, onChange, note }) {
  const more = words.filter(isExtra), n = more.length, f = more.filter(w => w.final).length
  return n > 0 && <label className="ck extra"><input type="checkbox" checked={on} onChange={e => onChange(e.target.checked)} /><span>Extra vocab (highly recommended)<small>Adds {n} word{n === 1 ? '' : 's'} that {n === 1 ? 'isn\'t' : 'aren\'t'} on the class vocab list{f > 0 && `, including ${f} from the final study guide`}. {note || 'Your progress counts only the main words.'}</small></span></label>
}
