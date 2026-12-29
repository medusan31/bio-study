// Shuffles that come out the same on every visit, so a saved answer still lines up with what the student saw.

export function steady(list, seed) {
  let h = 7
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) { h = (h * 1103515245 + 12345) >>> 0; const j = (h >>> 8) % (i + 1); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

/** For answer choices. `steady` hardly ever leaves the first one in place, so this mixes the seed much more. */
export function mixed(list, seed) {
  let h = 2166136261
  for (const c of '179/' + seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const next = () => { h = h + 0x6d2b79f5 | 0; let t = Math.imul(h ^ h >>> 15, h | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 }, a = [...list]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
