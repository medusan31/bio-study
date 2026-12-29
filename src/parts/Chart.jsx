import { useLayoutEffect, useRef, useState } from 'react'

export function useWidth() {
  const ref = useRef(), [w, set] = useState(0)
  // Measured before the page is shown, so charts don't push the text down afterward.
  useLayoutEffect(() => { set(Math.round(ref.current.getBoundingClientRect().width)); const ro = new ResizeObserver(e => set(Math.round(e[0].contentRect.width))); ro.observe(ref.current); return () => ro.disconnect() }, [])
  return [ref, w]
}
const T = ({ x, y, a = 'middle', f = 'var(--soft)', children }) => <text x={x} y={y} textAnchor={a} fontSize="13.5" fill={f}>{children}</text>

export function Climate({ title, temp, rain }) {
  const [ref, W] = useWidth(), H = 290, l = 46, r = 46, t = 26, pw = W - l - r, ph = H - t - 44
  const X = i => l + pw * (i + .5) / 12, Y = c => t + ph * (40 - c) / 60, P = cm => ph * cm / 30
  return <figure ref={ref}><figcaption>{title}</figcaption>{W === 0 && <div style={{ height: H }} />}{W > 0 && <svg width={W} height={H} role="img" aria-label={`Climate diagram. Average temperature by month in °C: ${temp.join(', ')}. Precipitation in cm: ${rain.map(m => m / 10).join(', ')}.`}>
    {[-20, 0, 20, 40].map(c => <g key={c}><path d={`M${l} ${Y(c)}H${W - r}`} stroke="var(--line)" /><T x={l - 7} y={Y(c) + 4} a="end" f="var(--pink)">{c}</T></g>)}
    {[0, 10, 20, 30].map(m => <T key={m} x={W - r + 7} y={t + ph - P(m) + 4} a="start" f="var(--act)">{m}</T>)}
    {rain.map((m, i) => <g key={i}><rect x={X(i) - pw / 34} width={pw / 17} y={t + ph - P(m / 10)} height={P(m / 10)} fill="var(--act)" opacity=".75" /><T x={X(i)} y={H - 24}>{'JFMAMJJASOND'[i]}</T></g>)}
    <path d={'M' + temp.map((c, i) => X(i) + ' ' + Y(c)).join('L')} fill="none" stroke="var(--pink)" strokeWidth="3.5" />
    <T x={2} y={14} a="start" f="var(--pink)">Temperature (°C)</T><T x={W - 2} y={14} a="end" f="var(--act)">Precipitation (cm)</T><T x={l + pw / 2} y={H - 4}>Month</T>
  </svg>}</figure>
}

/** A small climate graph for a whole biome. `temp` is usual and places vary by `spread`. `rain` is [drier places, wetter places] in cm. Every biome uses the same scales. */
export function BiomeGraph({ name, look, temp, spread, rain: [dry, wet] }) {
  const [ref, W] = useWidth(), H = 206, l = 38, r = 30, t = 24, pw = W - l - r, ph = H - t - 22, b = t + ph
  const X = i => l + pw * (i + .5) / 12, Y = c => t + ph * (40 - c) / 80, P = cm => ph * cm / 40, edge = d => temp.map((c, i) => X(i) + ' ' + Y(c + d)), range = a => `${Math.min(...a)} to ${Math.max(...a)}`
  return <figure ref={ref} className="biome"><figcaption>{name}</figcaption><p>{look}</p>{W === 0 && <div style={{ height: H }} />}{W > 0 && <svg width={W} height={H} role="img" aria-label={`Climate graph for ${name}. Usual monthly temperature: ${range(temp)} °C. Monthly precipitation: ${range(dry)} cm in drier places and ${range(wet)} cm in wetter ones.`}>
    {[-40, -20, 0, 20, 40].map(c => <g key={c}><path d={`M${l} ${Y(c)}H${W - r}`} stroke="var(--line)" /><T x={l - 6} y={Y(c) + 4} a="end" f="var(--pink)">{String(c).replace('-', '−')}</T><T x={W - r + 6} y={Y(c) + 4} a="start" f="var(--act)">{(c + 40) / 2}</T></g>)}
    {wet.map((m, i) => <g key={i} fill="var(--act)"><rect x={X(i) - pw / 34} width={pw / 17} y={b - P(m)} height={P(m) - P(dry[i])} opacity=".35" /><rect x={X(i) - pw / 34} width={pw / 17} y={b - P(dry[i])} height={P(dry[i])} opacity=".85" /><T x={X(i)} y={H - 6}>{'JFMAMJJASOND'[i]}</T></g>)}
    <path d={`M${edge(spread).join('L')}L${edge(-spread).reverse().join('L')}Z`} fill="var(--pink)" opacity=".25" /><path d={`M${edge(0).join('L')}`} fill="none" stroke="var(--pink)" strokeWidth="3" strokeLinejoin="round" />
    <T x={2} y={12} a="start" f="var(--pink)">Temperature (°C)</T><T x={W - 2} y={12} a="end" f="var(--act)">Precipitation (cm)</T>
  </svg>}</figure>
}

const nice = v => { const p = 10 ** Math.floor(Math.log10(v / 5)); return [1, 2, 2.5, 5, 10].map(m => m * p).find(s => v / s <= 5) }

/** Line chart. series: [{name, pts: [[x, y]], dash}], mark: a horizontal reference line {y, name}, events: vertical lines [{x, name}]. */
export function Lines({ title, x, y, series, mark, events = [], max, height = 290, label }) {
  const [ref, W] = useWidth(), H = height, ps = series.flatMap(s => s.pts)
  const mx = Math.max(...ps.map(p => p[0])), my = max || Math.max(...ps.map(p => p[1])), st = nice(my), top = max || Math.ceil(my / st) * st
  const l = 22 + String(top.toLocaleString()).length * 7, t = 26, pw = W - l - 16, ph = H - t - 44, xs = nice(mx)
  const X = v => l + pw * v / mx, Y = v => t + ph * (1 - Math.min(v, top) / top), color = i => i ? 'var(--pink)' : 'var(--act)'
  const ticks = [], xt = []
  for (let v = 0; v <= top + st / 1e6; v += st) ticks.push(v)
  for (let v = 0; v <= mx + xs / 1e6; v += xs) xt.push(v)
  return <figure ref={ref}>{title && <figcaption>{title}</figcaption>}{W === 0 && <div style={{ height: H }} />}{W > 0 && <svg width={W} height={H} role="img" aria-label={label || title}>
    {ticks.map(v => <g key={v}><path d={`M${l} ${Y(v)}H${W - 16}`} stroke="var(--line)" /><T x={l - 7} y={Y(v) + 4} a="end">{v.toLocaleString()}</T></g>)}
    {xt.map(v => <T key={v} x={X(v)} y={H - 24}>{v}</T>)}
    {mark && <><path d={`M${l} ${Y(mark.y)}H${W - 16}`} stroke="var(--ink)" strokeDasharray="5 5" /><T x={W - 18} y={Y(mark.y) - 7} a="end" f="var(--ink)">{mark.name}</T></>}
    {events.map((e, i) => <g key={e.name}><path d={`M${X(e.x)} ${t}V${t + ph}`} stroke="var(--ink)" strokeDasharray="5 5" /><T x={X(e.x) + (e.x > mx / 2 ? -7 : 7)} y={t + 11 + i * 17} a={e.x > mx / 2 ? 'end' : 'start'} f="var(--ink)">{e.name}</T></g>)}
    {series.map((s, i) => <path key={s.name} d={'M' + s.pts.map(p => X(p[0]) + ' ' + Y(p[1])).join('L')} fill="none" stroke={color(i)} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dash ? '2 8' : undefined} />)}
    <T x={2} y={14} a="start">{y}</T><T x={l + pw / 2} y={H - 4}>{x}</T>
  </svg>}
    {series.length > 1 && <p className="key">{series.map((s, i) => <span key={s.name}><i style={{ borderTop: `4px ${s.dash ? 'dotted' : 'solid'} ${color(i)}` }} />{s.name}</span>)}</p>}
  </figure>
}
