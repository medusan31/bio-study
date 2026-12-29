import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { grade } from '../shared/grade.js'
import { clearedBy, newest } from '../shared/quiz.js'
import { SIGN_IN, allQuestions, allSkills, question, terms } from './data.js'

const Store = createContext(null)
export const useStore = () => useContext(Store)
// When the student last cleared their weak spots. It is kept with the study guide answers, so it saves and syncs like them.
export const WEAK_CLEARED = 'weak-cleared'

const KEY = 'biology-guest'
/** Best scores in the games, and the chapters chosen for them. */
export const GAMES = 'biology-games'
/** Weak spots that were cleared since the list was last open. */
export const CLEARED = 'biology-cleared'
const empty = () => ({ user: null, quizzes: [], attempts: [], guide: {}, vocab: {} })
export const local = {
  get(k, fallback) { try { return JSON.parse(localStorage.getItem(k)) ?? fallback } catch { return fallback } },
  set(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch { /* private browsing: keep going without saving */ } },
}
const guest = () => ({ ...empty(), ...local.get(KEY, {}), user: null })
export const hasWork = g => g.attempts.length > 0 || g.quizzes.length > 0 || Object.keys(g.guide).length > 0 || Object.keys(g.vocab).length > 0
const reason = e => ({
  'auth/popup-blocked': 'Your browser blocked the sign-in window. Allow pop-ups for this site, then try again.',
  'auth/network-request-failed': 'Can\'t reach the sign-in service. Check your connection and try again.',
  'auth/unauthorized-domain': 'This web address isn\'t allowed to sign people in yet. Your teacher can add it in Firebase.',
  'resource-exhausted': 'The site has reached its free limit for today. Try again tomorrow.',
  'permission-denied': 'This account isn\'t allowed to do that.',
})[e.code] || 'Something went wrong. Please try again.'

export function StoreProvider({ children }) {
  const [state, setState] = useState(null), [problem, setProblem] = useState(''), [offer, setOffer] = useState(false), [cleared, setCleared] = useState([])
  const now = useRef(null), cloud = useRef(null), pending = useRef({ guide: {}, vocab: {} }), timer = useRef()

  const put = useCallback(next => { now.current = next; setState(next); if (!next.user) local.set(KEY, { ...next, user: undefined }) }, [])
  const failed = useCallback(e => { console.error(e); setProblem('Your last change wasn\'t saved. ' + reason(e)) }, [])

  useEffect(() => {
    if (!SIGN_IN) return put(guest())
    let stop, gone = false
    import('./cloud.js').then(c => {
      if (gone) return
      cloud.current = c
      stop = c.watch(async user => {
        if (!user) return put(guest())
        try { const next = await c.load(user); if (gone) return; put(next); setOffer(hasWork(guest())) }
        catch (e) { console.error(e); put(guest()); setProblem('You\'re signed in, but your saved work didn\'t load. ' + reason(e)) }
      })
    }).catch(e => { console.error(e); put(guest()); setProblem('Sign-in didn\'t load, so progress is only being saved on this device.') })
    return () => { gone = true; stop?.() }
  }, [put])

  // Another tab saved something. Use it, or this tab would overwrite it with older work.
  useEffect(() => {
    const f = e => { if ((e.key === KEY || e.key === null) && now.current && !now.current.user) { now.current = guest(); setState(now.current) } }
    addEventListener('storage', f)
    return () => removeEventListener('storage', f)
  }, [])

  const flush = useCallback(async () => {
    clearTimeout(timer.current)
    const uid = now.current?.user?.uid, values = {}
    for (const k of ['guide', 'vocab']) if (Object.keys(pending.current[k]).length) values[k] = pending.current[k]
    if (!uid || !Object.keys(values).length) return
    pending.current = { guide: {}, vocab: {} }
    try { await cloud.current.saveProgress(uid, values) }
    catch (e) { for (const k of ['guide', 'vocab']) pending.current[k] = { ...values[k], ...pending.current[k] }; failed(e) }
  }, [failed])

  useEffect(() => {
    const leave = () => document.visibilityState === 'hidden' && flush()
    document.addEventListener('visibilitychange', leave)
    return () => document.removeEventListener('visibilitychange', leave)
  }, [flush])

  const api = useMemo(() => {
    // Weak spots that these answers clear are shown sliding away: now in a note, and once more in the list the next time it's open.
    const celebrate = (before, added) => {
      const ids = clearedBy(allSkills, allQuestions, before, added, now.current.guide[WEAK_CLEARED])
      if (!ids.length) return
      setCleared(c => [...c, ...ids]); local.set(CLEARED, [...new Set([...local.get(CLEARED, []), ...ids])])
    }
    const save = (kind, values) => {
      const s = now.current
      put({ ...s, [kind]: { ...s[kind], ...values } })
      if (!s.user) return
      Object.assign(pending.current[kind], values)
      clearTimeout(timer.current)
      timer.current = setTimeout(flush, 2500)
    }
    return {
      setGuide: (ref, value) => save('guide', { [ref]: value }),
      clearWeak: () => save('guide', { [WEAK_CLEARED]: Date.now() }),
      setVocab: (key, value) => save('vocab', { [key]: value }),
      // `of` is the time of the quiz whose missed questions these were, if this is a redo.
      async addQuiz(items, of) {
        const s = now.current, t = Date.now(), quiz = { id: String(t), t, ...(of && s.quizzes.some(z => z.t === of) && { of }), items: items.map(({ part, when, ...i }) => ({ ...i, ok: grade(question[i.id], i.a, terms).ok })) }
        // `t` ties an answer to its quiz, and `when` is when it was checked, if that was before the end.
        const tries = quiz.items.map((i, n) => ({ id: i.id, ok: i.ok, t, ...(items[n].when && { when: items[n].when }) })).filter((_, n) => items[n].a !== null)
        celebrate(s.attempts, tries)
        put({ ...s, quizzes: newest([quiz, ...s.quizzes]), attempts: [...s.attempts, ...tries] })
        // Words from the vocab bank also update the student's list of known words.
        const known = Object.fromEntries(quiz.items.filter(i => question[i.id].key).map(i => [question[i.id].key, i.ok ? 1 : 0]))
        if (Object.keys(known).length) save('vocab', known)
        if (s.user) Promise.all([cloud.current.saveQuiz(s.user.uid, quiz), tries.length && cloud.current.saveAttempts(s.user.uid, tries)]).catch(failed)
        return quiz
      },
      // `unsaved` is what the student has answered so far in a quiz that isn't finished.
      addAttempt(item, unsaved = []) {
        const s = now.current, a = { id: item.id, ok: grade(question[item.id], item.a, terms).ok, t: Date.now() }
        celebrate([...s.attempts, ...unsaved], [a])
        put({ ...s, attempts: [...s.attempts, a] })
        if (s.user) cloud.current.saveAttempts(s.user.uid, [a]).catch(failed)
      },
      // Also deletes its redos, and takes all of those answers out of the skill scores. A quiz and its answers share the same time.
      async removeQuiz(t) {
        const times = [t, ...now.current.quizzes.filter(z => z.of === t).map(z => z.t)], left = s => s.attempts.filter(a => !times.includes(a.t)), uid = now.current.user?.uid
        try { if (uid) await cloud.current.removeQuiz(uid, times, left(now.current)) } catch (e) { console.error(e); throw new Error(reason(e)) }
        const s = now.current
        put({ ...s, quizzes: s.quizzes.filter(z => !times.includes(z.t)), attempts: left(s) })
      },
      clearedShown: () => setCleared(c => c.slice(1)),
      async clearProgress() {
        const uid = now.current.user?.uid
        clearTimeout(timer.current)
        try { if (uid) await cloud.current.clearProgress(uid) } catch (e) { console.error(e); throw new Error(reason(e)) }
        pending.current = { guide: {}, vocab: {} }
        for (const k of ['biology-quiz', 'biology-vocab-quiz', 'biology-crosswords', CLEARED, GAMES]) local.set(k, null)
        put({ ...empty(), user: now.current.user })
      },
      async signIn() {
        try { setProblem(''); await cloud.current.signIn(); return true }
        catch (e) { if (['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code)) return false; console.error(e); throw new Error(reason(e)) }
      },
      async signOut() { await flush(); setOffer(false); await cloud.current.leave() },
      async remove() { try { clearTimeout(timer.current); await cloud.current.removeMe() } catch (e) { console.error(e); throw new Error(reason(e)) } },
      // Work done on this device before signing in. The student chooses, because the device may be shared.
      async takeWork(yes) {
        setOffer(false)
        const g = guest(), s = now.current
        if (!yes) return local.set(KEY, null)
        const next = { ...s, quizzes: newest([...g.quizzes, ...s.quizzes]), attempts: [...g.attempts, ...s.attempts].sort((a, b) => a.t - b.t), guide: { ...g.guide, ...s.guide }, vocab: { ...g.vocab, ...s.vocab } }
        put(next)
        try {
          for (const z of g.quizzes) if (!s.quizzes.some(x => x.t === z.t)) await cloud.current.saveQuiz(s.user.uid, z)
          if (g.attempts.length) await cloud.current.saveAttempts(s.user.uid, g.attempts)
          await cloud.current.saveProgress(s.user.uid, { guide: next.guide, vocab: next.vocab })
          local.set(KEY, null)
        } catch (e) { failed(e) }
      },
      cloud: () => cloud.current,
      dismiss: () => setProblem(''),
    }
  }, [put, flush, failed])

  const value = useMemo(() => ({ ...api, state, problem, offer, cleared }), [api, state, problem, offer, cleared])
  return <Store.Provider value={value}>{children}</Store.Provider>
}
