import { useEffect, useMemo, useState } from 'react'
import { skillStats } from '../../shared/quiz.js'
import { activities, allQuestions, allSkills, isExtra, vocab, vocabKey } from '../data.js'
import { useStore } from '../store.jsx'
import { Past, Skills } from './Home.jsx'

const ACTS = Object.values(activities).flat(), day = t => t ? new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Never'
// Extra vocab doesn't count, the same as on the student's own pages.
const MAIN = vocab.filter(v => !isExtra(v))
const summary = s => {
  const n = s.attempts.length, stats = skillStats(allSkills, allQuestions, s.attempts)
  return { ...s, n, pct: n ? Math.round(100 * s.attempts.filter(a => a.ok).length / n) : null, done: ACTS.filter(a => s.guide[a.ref]?.d).length, known: MAIN.filter(v => s.vocab[vocabKey(v)] === 1).length, weak: stats.filter(x => x.weak), stats }
}

function useCloud(fn, deps) {
  const [r, set] = useState({}), [n, again] = useState(0)
  useEffect(() => { let on = true; set({}); fn().then(d => on && set({ data: d }), e => { console.error(e); on && set({ error: true }) }); return () => { on = false } }, [...deps, n]) // eslint-disable-line
  return [r, () => again(n + 1)]
}
const Failed = ({ again }) => <div className="notice"><p>The student list didn't load.</p><button className="btn" onClick={again}>Try again</button></div>
const Closed = () => <main className="w narrow"><h1>For teachers only</h1><p>This page needs teacher access. <a href="#account">Go to your account</a></p></main>

const SORTS = { name: ['Name', (a, b) => a.name.localeCompare(b.name)], pct: ['Lowest score', (a, b) => (a.pct ?? 101) - (b.pct ?? 101)], weak: ['Most weak spots', (a, b) => b.weak.length - a.weak.length], updated: ['Least recently active', (a, b) => a.updated - b.updated] }

export default function Students() {
  const { state, cloud } = useStore()
  return state.user?.teacher ? <List cloud={cloud()} mine={state.user.uid} /> : <Closed />
}

function List({ cloud, mine }) {
  const [{ data, error }, again] = useCloud(() => cloud.allStudents(), []), [find, setFind] = useState(''), [sort, setSort] = useState('name')
  const all = useMemo(() => (data || []).filter(s => s.uid !== mine).map(summary), [data, mine])
  const rows = all.filter(s => (s.name + ' ' + s.email).toLowerCase().includes(find.trim().toLowerCase())).sort(SORTS[sort][1])
  const common = allSkills.map(k => ({ ...k, n: all.filter(s => s.weak.some(w => w.id === k.id)).length })).filter(k => k.n).sort((a, b) => b.n - a.n).slice(0, 5)
  return <main className="w"><h1>Students</h1>{error ? <Failed again={again} /> : !data ? <p>Loading students…</p> : !all.length ? <p className="lead">No students have signed in yet. They will appear here after they do.</p> : <>
    {common.length > 0 && <section><h2 className="band">Most common weak spots</h2><div className="bars">{common.map(k => <div key={k.id}><span>{k.name}</span><div className="track"><i style={{ width: `${100 * k.n / all.length}%` }} /></div><b>{k.n}/{all.length}</b></div>)}</div></section>}
    <h2 className="band">{all.length} student{all.length === 1 ? '' : 's'}</h2>
    <div className="tools"><label>Search<input id="find" type="search" value={find} onChange={e => setFind(e.target.value)} placeholder="Name or email" /></label><label>Sort by<select id="sort" value={sort} onChange={e => setSort(e.target.value)}>{Object.entries(SORTS).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</select></label></div>
    <div className="scroll"><table className="stack wide"><thead><tr>{['Student', 'Score', 'Questions', 'Weak spots', 'Activities', 'Words known', 'Last active'].map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>{rows.map(s => <tr key={s.uid}><td><a href={'#student-' + s.uid}>{s.name || s.email}</a><small>{s.email}</small></td><td data-l="Score">{s.pct === null ? 'None yet' : s.pct + '%'}</td><td data-l="Questions">{s.n}</td><td data-l="Weak spots">{s.weak.length}</td><td data-l="Activities">{s.done} of {ACTS.length}</td><td data-l="Words known">{s.known} of {MAIN.length}</td><td data-l="Last active">{day(s.updated)}</td></tr>)}</tbody></table></div>
    {!rows.length && <p>No student matches that search.</p>}
    <p className="hint">Scores count every question a student has answered, including retries. Use them to see who needs help, not as grades: the site can't stop a student from looking up answers.</p></>}</main>
}

export function Student({ uid }) {
  const { state, cloud } = useStore()
  return state.user?.teacher ? <One uid={uid} cloud={cloud()} /> : <Closed />
}

function One({ uid, cloud }) {
  const [{ data, error }, again] = useCloud(() => cloud.oneStudent(uid), [uid]), [sure, setSure] = useState(false), [bad, setBad] = useState(false)
  if (error) return <main className="w"><Failed again={again} /></main>
  if (data === undefined) return <main className="w"><p>Loading…</p></main>
  if (!data) return <main className="w"><h1>Student not found</h1><a href="#students">Back to students</a></main>
  const s = summary(data), remove = () => cloud.removeStudent(uid).then(() => { location.hash = 'students' }, e => { console.error(e); setBad(true) })
  return <main className="w"><p><a href="#students">Back to students</a></p><h1>{s.name || s.email}</h1><p className="lead">{s.pct === null ? 'No questions answered yet' : `${s.pct}% correct on ${s.n} question${s.n === 1 ? '' : 's'}`}, {s.done} of {ACTS.length} activities, {s.known} of {MAIN.length} words known</p>
    <Skills stats={s.stats} none="No questions answered yet." /><Past quizzes={s.quizzes} link={false} none="No quizzes yet." />
    <section className="les"><h2>Delete this student's data</h2>{sure ? <><p>This permanently deletes {s.name || 'this student'}'s quizzes and progress. They can still sign in and start again.</p><div className="btns"><button className="btn danger" onClick={remove}>Delete it</button><button className="btn alt" onClick={() => setSure(false)}>Keep it</button></div>{bad && <p className="error" role="alert">It wasn't deleted. Please try again.</p>}</> : <button className="btn alt" onClick={() => setSure(true)}>Delete data</button>}</section></main>
}
