import { memo } from 'react'

// Onion-skin cells, drawn the same way each time so the header doesn't jump around.
function draw(seed, x0, x1, y1, w, h) {
  let r = seed
  const R = () => (r = (r * 16807 + 11) % 2147483647) / 2147483647
  R(); R()
  const out = []
  for (let y = -20, j = 0; y < y1; y += h, j++)
    for (let x = x0 - (j % 2) * w * 0.47; x < x1; x += w) {
      const a = () => (R() - 0.5) * 16, X = p => x + p * w
      out.push({
        x, d: `M${X(.05) + a()} ${y + 4} L${X(.93) + a()} ${y + 3} L${X(1)} ${y + h * .48} L${X(.92) + a()} ${y + h - 4} L${X(.04) + a()} ${y + h - 4} L${X(-.01)} ${y + h * .48}Z`,
        cx: X(.27 + R() * .46), cy: y + h * (.35 + R() * .3),
      })
    }
  return out
}
const wide = draw(99, 430, 1240, 420, 150, 58)

export default memo(function Cells() {
  return <svg className="cells" aria-hidden="true" preserveAspectRatio="xMaxYMid slice" viewBox="0 0 1200 400">
    {wide.map((c, i) => {
      const o = Math.min(1, Math.max(0, c.x - 540) / 340)
      return o > 0 && <g key={i} opacity={o}><path d={c.d} fill="#2f8f4e" fillOpacity=".45" stroke="#a6e3a1" strokeOpacity=".7" strokeWidth="3" strokeLinejoin="round" /><circle cx={c.cx} cy={c.cy} r="8.5" fill="#f472a6" /></g>
    })}
  </svg>
})
