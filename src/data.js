import { firebaseConfig } from './firebase-config.js'
import guides from './data/guides.json'
import questions from './data/questions.json'
import skills from './data/skills.json'
import vocab from './data/vocab.json'
import science from './data/science.json'
import crosswords from './data/crosswords.json'
import { keyOf } from '../shared/vocab.js'

export { crosswords, guides, questions, skills, vocab }
export const chapters = guides.filter(g => g.id !== 'M')
export const question = Object.fromEntries(questions.map(q => [q.id, q]))
export const skill = Object.fromEntries(skills.map(s => [s.id, s]))
export const terms = vocab.map(v => v.term)
export const guideHash = id => id === 'M' ? 'microscope' : 'chapter-' + id
export const lessonHash = lesson => 'chapter-' + lesson.split('–')[0].replace('.', '-')
export const activities = Object.fromEntries(guides.map(g => [g.id, g.lessons.flatMap(l => l.b).filter(b => b.ref)]))
export const vocabKey = keyOf
// The vocab quiz and crosswords add the scientific method and leave out the microscope.
export const words = [...science, ...vocab.filter(v => v.ch !== 'M')]
export const word = Object.fromEntries(words.map(w => [keyOf(w), w]))
export const wordTerms = words.map(w => w.term)
export const lessonName = Object.fromEntries([['S', 'Scientific method'], ...guides.flatMap(g => g.lessons.map(l => [l.id, `${l.id} ${l.title}`]))])
export const SIGN_IN = !!firebaseConfig || import.meta.env.VITE_EMULATOR === '1'
