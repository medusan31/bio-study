// Everything that talks to Firebase. Loaded only when sign-in is set up.
import { newest } from '../shared/quiz.js'
import { initializeApp } from 'firebase/app'
import { OAuthProvider, connectAuthEmulator, deleteUser, getAuth, onAuthStateChanged, reauthenticateWithPopup, signInWithCredential, signInWithPopup, signOut } from 'firebase/auth'
import { FieldPath, arrayUnion, collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore, limit, orderBy, query, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { firebaseConfig, microsoftTenant } from './firebase-config.js'

const TEST = import.meta.env.VITE_EMULATOR === '1'
const app = initializeApp(TEST ? { apiKey: 'test', projectId: 'demo-bio', authDomain: 'localhost' } : firebaseConfig)
const auth = getAuth(app), db = getFirestore(app)
if (TEST) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(db, '127.0.0.1', 8080)
  window.testSignIn = who => signInWithCredential(auth, new OAuthProvider('microsoft.com').credential({ idToken: JSON.stringify({ sub: who, email: who + '@school.test', name: who }) }))
}

const KEEP = 1500
const provider = () => { const p = new OAuthProvider('microsoft.com'); p.setCustomParameters({ tenant: microsoftTenant, prompt: 'select_account' }); return p }
const student = uid => doc(db, 'users', uid)
const quizzesOf = uid => collection(db, 'users', uid, 'quizzes')
const lastQuizzes = async uid => newest((await getDocs(query(quizzesOf(uid), orderBy('t', 'desc'), limit(240)))).docs.map(d => ({ id: d.id, ...d.data() })))
const clean = d => ({ attempts: d?.attempts || [], guide: d?.guide || {}, vocab: d?.vocab || {} })

export const watch = fn => onAuthStateChanged(auth, fn)
export const signIn = () => signInWithPopup(auth, provider())
export const leave = () => signOut(auth)

export async function load(user) {
  const { claims } = await user.getIdTokenResult(), me = { name: claims.name || '', email: claims.email || '' }
  const [saved, quizzes, teacher] = await Promise.all([getDoc(student(user.uid)), lastQuizzes(user.uid), getDoc(doc(db, 'teachers', user.uid))])
  const data = clean(saved.data()), extra = data.attempts.length > KEEP
  if (extra) data.attempts = data.attempts.slice(-KEEP)
  if (!saved.exists()) await setDoc(student(user.uid), { ...me, updated: serverTimestamp() })
  else if (extra || saved.data().name !== me.name || saved.data().email !== me.email) await updateDoc(student(user.uid), { ...me, ...(extra ? { attempts: data.attempts } : {}) })
  return { user: { uid: user.uid, nick: me.name || me.email || 'My account', email: me.email, teacher: teacher.exists() }, quizzes, ...data }
}

// Each activity is replaced whole, so "Start over" really clears the old answers.
export const saveProgress = (uid, values) => {
  const fields = Object.entries(values).flatMap(([kind, items]) => Object.entries(items).flatMap(([k, v]) => [new FieldPath(kind, k), v]))
  return fields.length ? updateDoc(student(uid), 'updated', serverTimestamp(), ...fields) : Promise.resolve()
}
export const saveAttempts = (uid, list) => setDoc(student(uid), { attempts: arrayUnion(...list), updated: serverTimestamp() }, { merge: true })
export const saveQuiz = (uid, quiz) => setDoc(doc(db, 'users', uid, 'quizzes', String(quiz.t)), { t: quiz.t, items: quiz.items, ...(quiz.of && { of: quiz.of }) })

export async function removeQuiz(uid, times, attempts) {
  await updateDoc(student(uid), { attempts, updated: serverTimestamp() })
  for (const t of times) await deleteDoc(doc(db, 'users', uid, 'quizzes', String(t)))
}

const eraseQuizzes = async uid => { for (const d of (await getDocs(quizzesOf(uid))).docs) await deleteDoc(d.ref) }
export async function clearProgress(uid) {
  await eraseQuizzes(uid)
  await updateDoc(student(uid), { attempts: [], guide: {}, vocab: {}, updated: serverTimestamp() })
}
async function erase(uid) {
  await eraseQuizzes(uid)
  await deleteDoc(student(uid))
}
export async function removeMe() {
  const user = auth.currentUser
  if (!TEST) await reauthenticateWithPopup(user, provider())
  await erase(user.uid)
  await deleteUser(user)
}

// Teacher page. The rules refuse these for everyone else.
export const allStudents = async () => (await getDocs(collection(db, 'users'))).docs.map(d => ({ uid: d.id, name: d.data().name, email: d.data().email, updated: d.data().updated?.toMillis() || 0, ...clean(d.data()) }))
export const oneStudent = async uid => { const [d, quizzes] = await Promise.all([getDoc(student(uid)), lastQuizzes(uid)]); return d.exists() ? { uid, name: d.data().name, email: d.data().email, quizzes, ...clean(d.data()) } : null }
export const removeStudent = erase
