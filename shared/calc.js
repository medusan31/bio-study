/**
 * Works out a sum typed on the calculator, such as "50000×10%" or "(6+9)÷3". Returns null if it isn't finished or makes no sense.
 * As on a phone, "200+10%" adds 10% of 200.
 */
export function calculate(text) {
  const parts = text.replace(/[,\s]/g, '').replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−').match(/\d+\.(?!\d)|\d*\.?\d+(?:e[+−]?\d+)?|[^\d]/g) || []
  let i = 0
  const fail = () => { throw new Error('unfinished') }
  const atom = () => {
    const p = parts[i++]
    if (p === '−') return { v: -atom().v }
    if (p === '(') { const v = sum(); if (parts[i++] !== ')') fail(); return percent(v) }
    if (p === undefined || !/^[\d.]+(e[+−]?\d+)?$/.test(p)) fail()
    return percent(Number(p.replace('−', '-')))
  }
  const percent = v => { let pct = false; while (parts[i] === '%') { v /= 100; i++; pct = true } return { v, pct } }
  const product = () => {
    let a = atom()
    for (;;) {
      const op = parts[i]
      if (op === '×' || op === '÷') { i++; const b = atom().v; a = { v: op === '×' ? a.v * b : a.v / b } }
      else if (op === '(') a = { v: a.v * atom().v }
      else return a
    }
  }
  const sum = () => {
    let a = product().v
    while (parts[i] === '+' || parts[i] === '−') { const sign = parts[i++] === '+' ? 1 : -1, b = product(); a += sign * (b.pct ? a * b.v : b.v) }
    return a
  }
  try { const v = sum(); return i === parts.length && Number.isFinite(v) ? Number(v.toPrecision(12)) : null } catch { return null }
}

export const show = v => v !== 0 && (Math.abs(v) >= 1e12 || Math.abs(v) < 1e-6) ? v.toExponential(5).replace(/\.?0+e/, 'e').replace('e+', 'e').replace('-', '−') : v.toLocaleString('en-US', { maximumSignificantDigits: 10 }).replace('-', '−')
