import { firebaseConfig } from './firebase-config.js'
import guides from './data/guides.json'
import questions from './data/questions.json'
import skills from './data/skills.json'
import vocab from './data/vocab.json'
import science from './data/science.json'
import crosswords from './data/crosswords.json'
import { alsoRight, keyOf, plain } from '../shared/vocab.js'
import { normalize } from '../shared/grade.js'

export { crosswords, guides, questions, skills, vocab }
export const chapters = guides.filter(g => g.id !== 'M')
export const terms = vocab.map(v => v.term)

// Every word in the vocab bank for Chapters 2 to 7 can be a quiz question. Words that already have a question of their own use that one.
const own = questions.filter(q => q.type === 'vocab'), taken = new Set()
export const wordQuestions = vocab.filter(v => v.ch !== 'M').map(v => {
  const q = own.find(q => !taken.has(q.id) && q.answers.some(a => normalize(a) === normalize(plain(v))))
  if (q) { taken.add(q.id); return q }
  return { id: 'word:' + keyOf(v), key: keyOf(v), ch: +v.ch, skill: 'word:' + v.lesson, type: 'vocab', q: v.def, answers: [plain(v), ...alsoRight(v)], why: v.tip, confused: [] }
})
/** The questions that aren't typed vocab. */
export const mainQuestions = questions.filter(q => q.type !== 'vocab')
/** Everything that can be asked, for finding a similar question. */
export const allQuestions = [...questions, ...wordQuestions.filter(q => q.key)]
export const question = Object.fromEntries(allQuestions.map(q => [q.id, q]))
/** Every skill, plus one for each lesson's vocab words. */
export const allSkills = [...skills, ...chapters.flatMap(g => g.lessons.map(l => ({ id: 'word:' + l.id, ch: +g.id, name: `Vocab from ${l.id} ${l.title}`, lesson: l.id })))]
export const skill = Object.fromEntries(allSkills.map(s => [s.id, s]))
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
