import { useEffect, useRef, useState } from 'react'
import { calculate, show } from '../../shared/calc.js'

const KEYS = ['C', '(', ')', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '%', '=']
const NAMES = { C: 'Clear', '÷': 'Divide', '×': 'Multiply', '−': 'Subtract', '+': 'Add', '.': 'Decimal point', '%': 'Percent', '=': 'Equals', '(': 'Open bracket', ')': 'Close bracket' }
const pretty = s => s.replace(/\d+(?=\.|\D|$)/g, (d, at) => /[.\de]/.test(s[at - 1] || '') ? d : d.replace(/\B(?=(\d{3})+$)/g, ','))

export default function Calculator() {
  const [open, setOpen] = useState(false), [text, setText] = useState(''), [sum, setSum] = useState(''), [bad, setBad] = useState(false), box = useRef(), opener = useRef()
  const answer = calculate(text)
  useEffect(() => { if (open) box.current?.focus({ preventScroll: true }) }, [open])
  const close = () => { setOpen(false); setTimeout(() => opener.current?.focus({ preventScroll: true })) }
  const press = k => {
    setBad(false)
    if (k === 'C') { setText(''); setSum(''); return }
    if (k === '⌫') { setSum(''); setText(text.slice(0, -1)); return }
    if (k === '=') { if (answer === null) return setBad(!!text); setSum(pretty(text) + ' ='); setText(String(answer).replace('-', '−').replace('e+', 'e')); return }
    // After an answer, a number starts a new sum and a sign carries on from the answer.
    const fresh = sum && /[\d.(]/.test(k)
    setSum('')
    setText(t => fresh ? k : t.length > 40 ? t : /[+−×÷]/.test(k) && /[+×÷−]$/.test(t) && !(k === '−' && /[×÷]$/.test(t)) ? t.slice(0, -1) + k : t + k)
  }
  const type = e => {
    if (e.key === 'Escape') return close()
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const k = { '*': '×', x: '×', '/': '÷', '-': '−', Enter: '=', Backspace: '⌫', Delete: 'C', c: 'C' }[e.key] || e.key
    if (e.key === 'Enter' && e.target !== box.current) return
    if (KEYS.includes(k) || k === '⌫') { e.preventDefault(); press(k) }
  }
  if (!open) return <button ref={opener} className="btn calc-open" onClick={() => setOpen(true)}>Calculator</button>
  return <section className="calc" ref={box} tabIndex="-1" role="dialog" aria-label="Calculator" onKeyDown={type}>
    <div className="bar"><b>Calculator</b><button className="link" onClick={close}>Close</button></div>
    <div className="screen"><small>{bad ? 'That sum isn\'t finished' : sum || (text && answer !== null && /\D/.test(text.replace(/[.,]/g, '')) ? '= ' + show(answer) : '\u00a0')}</small><output aria-live="polite">{sum ? show(answer) : pretty(text) || '0'}</output></div>
    <div className="keys">{KEYS.map(k => <button key={k} aria-label={NAMES[k]} className={/\d|\./.test(k) ? '' : k === '=' ? 'eq' : 'op'} onClick={() => press(k)}>{k}</button>)}</div>
    <button className="link" onClick={() => press('⌫')}>Delete last</button></section>
}
