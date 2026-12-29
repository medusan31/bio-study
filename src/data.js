import { firebaseConfig } from './firebase-config.js'
import guides from './data/guides.json'
import questions from './data/questions.json'
import labQuestions from './data/lab.json'
import ideas from './data/ideas.json'
import skills from './data/skills.json'
import vocab from './data/vocab.json'
import crosswords from './data/crosswords.json'
import { TWINS, alsoRight, isFinals, keyOf, plain } from '../shared/vocab.js'
import { normalize } from '../shared/grade.js'

export { crosswords, guides, questions, skills, vocab }
export const chapters = guides.filter(g => /\d/.test(g.id))
export const terms = vocab.map(v => v.term)

// Every word in the vocab bank for Chapters 1 to 7 can be a quiz question. Words that already have a question of their own use that one.
const own = questions.filter(q => q.type === 'vocab'), taken = new Set()
const everyWord = vocab.filter(v => /\d/.test(v.ch)).map(v => {
  const q = own.find(q => !taken.has(q.id) && q.answers.some(a => normalize(a) === normalize(plain(v))))
  if (q) { taken.add(q.id); return q }
  return { id: 'word:' + keyOf(v), key: keyOf(v), ch: +v.ch, skill: 'word:' + v.lesson, type: 'vocab', twin: v.term in TWINS, q: v.def, answers: [plain(v), ...alsoRight(v)], why: v.ex, confused: [] }
})
/** The words a quiz can ask about: heterotroph, but not also consumer. */
export const wordQuestions = everyWord.filter(q => !q.twin)
/** The questions that aren't typed vocab. */
export const mainQuestions = questions.filter(q => q.type !== 'vocab')
/** Every question, including ones that only older quizzes have asked. */
export const allQuestions = [...questions, ...everyWord.filter(q => q.key)]
/** Everything that can be asked now, for finding a similar question. */
export const askable = allQuestions.filter(q => !q.twin)
/** Microscope and lab questions stay out of `allQuestions`, so quizzes, topics and counts never include them. */
export const question = Object.fromEntries([...allQuestions, ...labQuestions].map(q => [q.id, q]))
/** Every skill, plus one for each lesson's vocab words. */
export const allSkills = [...skills, ...chapters.flatMap(g => g.lessons.map(l => ({ id: 'word:' + l.id, ch: +g.id, name: `Vocab from ${l.id} ${l.title}`, lesson: l.id })))]
export const skill = Object.fromEntries(allSkills.map(s => [s.id, s]))
export const guideHash = id => ({ M: 'microscope', L: 'lab' })[id] || 'chapter-' + id
export const lessonHash = lesson => 'chapter-' + lesson.split('–')[0].replace('.', '-')
export const activities = Object.fromEntries(guides.map(g => [g.id, g.lessons.flatMap(l => l.b).filter(b => b.ref)]))
export const vocabKey = keyOf
// The vocab quiz and crosswords leave out the microscope and lab equipment.
export const words = vocab.filter(v => /\d/.test(v.ch))
// The class list stops at Chapter 5, so Chapters 6 and 7 have no extra words. All of theirs count.
const listed = new Set(vocab.filter(isFinals).map(w => w.ch))
export const hasList = ch => listed.has(ch)
export const isExtra = w => listed.has(w.ch) && !isFinals(w)
/** Leave out the extra words unless the student asked for them. */
export const pickWords = (list, extra) => extra ? list : list.filter(w => !isExtra(w))
/** The words that count toward finishing a chapter. Extra words never do. */
export const mainWords = ch => vocab.filter(w => w.ch === ch && !isExtra(w))
export const word = Object.fromEntries(words.map(w => [keyOf(w), w]))
export const wordTerms = words.map(w => w.term)
export const lessonName = Object.fromEntries(guides.flatMap(g => g.lessons.map(l => [l.id, `${l.id} ${l.title}`])))
export const SIGN_IN = !!firebaseConfig || import.meta.env.VITE_EMULATOR === '1'
export { ideas, labQuestions }
