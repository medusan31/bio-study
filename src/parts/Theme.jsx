import { useEffect, useState } from 'react'
import { local } from '../store.jsx'

const KEY = 'biology-theme', device = matchMedia('(prefers-color-scheme: dark)')

/** Follows the device until the student picks a mode, then remembers the pick. index.html applies it before the page draws. */
export default function Theme() {
  const [pick, setPick] = useState(() => local.get(KEY, null)), [dark, setDark] = useState(device.matches)
  useEffect(() => { const f = () => setDark(device.matches); device.addEventListener('change', f); return () => device.removeEventListener('change', f) }, [])
  useEffect(() => { const f = e => { if (e.key !== KEY) return; const t = local.get(KEY, null); if (t) document.documentElement.dataset.theme = t; setPick(t) }; addEventListener('storage', f); return () => removeEventListener('storage', f) }, [])
  const now = pick || (dark ? 'dark' : 'light'), next = now === 'dark' ? 'light' : 'dark'
  const change = () => { local.set(KEY, next); document.documentElement.dataset.theme = next; setPick(next) }
  return <button className="theme" onClick={change} aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`}><svg viewBox="0 0 24 24" aria-hidden="true">{next === 'dark'
    ? <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" fill="currentColor" />
    : <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="12" cy="12" r="4.2" fill="currentColor" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></g>}</svg><span>{next === 'dark' ? 'Dark' : 'Light'}<b> mode</b></span></button>
}
