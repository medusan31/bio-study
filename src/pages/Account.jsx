import { useState } from 'react'
import { SIGN_IN } from '../data.js'
import { useStore } from '../store.jsx'

export default function Account() {
  const { state, signIn, signOut, remove } = useStore(), [error, setError] = useState(''), [busy, setBusy] = useState(false), [sure, setSure] = useState(false)
  const run = async (fn, go) => { setBusy(true); setError(''); try { if (await fn() !== false && go) location.hash = go } catch (e) { setError(e.message) } finally { setBusy(false) } }
  const oops = error && <p className="error" role="alert">{error}</p>
  if (!SIGN_IN) return <main className="w narrow"><h1>Sign in</h1><p>Sign-in isn't set up yet. Your work is saved in this browser.</p></main>
  const sees = <p>Your teacher can see your name, school email, quiz results, vocab progress and study guide work, including answers you type.</p>
  if (!state.user) return <main className="w narrow"><h1>Sign in</h1><p className="lead">Use your school Microsoft account to keep your progress on any device.</p>{sees}
    <button className="btn go" disabled={busy} onClick={() => run(signIn, 'home')}><svg width="20" height="20" viewBox="0 0 21 21" aria-hidden="true" style={{ marginRight: 12 }}><path fill="#f25022" d="M0 0h10v10H0z" /><path fill="#7fba00" d="M11 0h10v10H11z" /><path fill="#00a4ef" d="M0 11h10v10H0z" /><path fill="#ffb900" d="M11 11h10v10H11z" /></svg>{busy ? 'One moment…' : 'Sign in with Microsoft'}</button>{oops}
    <p className="hint">You can use the site without signing in, but your work stays in this browser.</p></main>
  return <main className="w narrow"><h1>{state.user.nick}</h1><p className="lead">{state.user.email}</p>{state.user.teacher ? <p>You have teacher access. <a href="#students">See your students</a></p> : sees}
    <button className="btn" disabled={busy} onClick={() => run(signOut, 'home')}>Sign out</button><p className="hint">On a shared computer, sign out when you finish.</p>
    {!state.user.teacher && <details><summary>Teacher setup</summary><p>To get teacher access, add this ID to the “teachers” list in Firebase: <b style={{ overflowWrap: 'anywhere' }}>{state.user.uid}</b></p></details>}
    <section className="les"><h2>Delete my saved work</h2>{sure ? <><p>This permanently deletes your quizzes and progress from the site. Your school account isn't affected.</p><div className="btns"><button className="btn danger" disabled={busy} onClick={() => run(remove, 'home')}>Delete everything</button><button className="btn alt" onClick={() => setSure(false)}>Keep it</button></div></> : <button className="btn alt" onClick={() => setSure(true)}>Delete my saved work</button>}{oops}</section></main>
}
