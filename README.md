# Biology practice

A free biology study website for Chapters 1 to 7, plus guides to using a microscope and to lab equipment and safety. Students take quizzes, work through interactive study guides, learn vocab, solve crosswords and try simulators. It works without an account. Microsoft sign-in is built but turned off. Once it's on, progress follows students to any device and their teacher can see how they're doing.

**Open the site:** https://medusan31.github.io/bio-study/

| Chapter | Topic | Quiz questions |
| --- | --- | --- |
| 1 | Overview of Science and Life (mini chapter) | 18 |
| 2 | Chemistry of Life | 68 |
| 3 | The Biosphere | 45 |
| 4 | Ecosystems | 47 |
| 5 | Populations | 41 |
| 6 | Communities and Ecosystem Dynamics | 41 |
| 7 | Humans and Global Change | 40 |

## What's on the site

- **Quizzes:** 339 questions covering 41 topics. Every answer choice has its own explanation. After a miss, students can practice a similar question, starting with ones that test the same idea.
- **Question pool:** sliders under **Customize pool** set how many questions from each chapter, and how many of 176 vocab words, go into the pool. Each quiz pulls from the pool in proportion, so short quizzes stay balanced. A line marks each default. By default, the pool has 278 questions, with fewer from Chapter 1, a little more from Chapter 2 and about 15% vocab. The pool is remembered in that browser, and the questions in it are chosen again for each quiz.
- **Typed answers:** 47 multiple choice questions have one short, clear answer. About 30% of the time, they appear without their choices, and students type the answer. Element symbols, units and small typos are accepted.
- **Review:** each question is a row that opens to show the student's answer, the right answer and the explanations. Redoing missed questions counts toward the quiz they came from, and the first score always stays visible.
- **Study guides:** one for each chapter and one for the microscope, with 126 activities.
- **Vocab:** 191 terms, with flashcards and a matching game in each guide. Lists, games and new crosswords start with the main words, which are the class vocab list plus every word from Chapters 6 and 7. An **Extra vocab (highly recommended)** switch adds the rest. Progress counts only the main words. Chapters 6 and 7 aren't on the class list, so all of their words are main words.
- **Quick tour:** an optional walkthrough on the home page. Students can jump to any part or close it.
- **Vocab quiz:** students type the word for most meanings and choose the meaning for the rest. Results show which lessons to work on. It starts with the class list for Chapters 1 to 5 and every word from Chapters 6 and 7, and students can add the extra vocab.
- **Crosswords:** one for each of Chapters 2 to 7, plus two that are new every time. **Finals study** takes 14 words spread evenly across Chapters 1 to 7. It uses the main words, plus the extra ones if a student turns those on. **Custom crossword** has a slider for each chapter, a choice of size and a word bank. They play like a newspaper app's crossword, with keyboard controls, on-screen keys on phones, a pencil, a **Restart** button and a timer that stops after 3 minutes without activity. Nothing is marked right or wrong unless a student uses Check or turns on **Instant check**. They can also reveal letters, show a word bank or print the puzzle. In a puzzle with words from more than one chapter, each clue ends with its chapter. Typing goes to the highlighted word wherever the student last clicked.
- **Words that mean the same thing**, such as heterotroph and consumer, are shown together, both are accepted, and a quiz never asks about both. The pairs are in `shared/vocab.js`.
- **Calculator:** a button on quizzes, study guides and the simulators that use math.
- **Periodic table:** element types are color coded, and Roman numerals show valence electrons the way the class counts them. The interactive one is in the Chapter 2 guide and with the simulators. A plain one opens from a button on questions about atoms, elements and bonds.
- **Simulators:** a macromolecule builder that shows how the pieces bond, population growth, two interacting species with limiting factors, ecological pyramids with a unit conversion table, and an interactive periodic table.
- **Ordering questions:** students put five species in order by trophic level, using how much of a chemical is in each one. The whole order has to be right to count. The review shows which levels were wrong and explains each one.
- **Biome graphs:** questions that ask for a biome have a climate graph for each of the 10 land biomes, so students match a question's numbers to a graph and don't have to memorize any. The graphs show a range, because real places vary. They're in `src/data/biomes.json`.
- **Matching questions:** students match four terms to four choices, and all four have to be right to count.
- **Answer choices** are scrambled every time a question comes up, except for labels such as "Sample 1" and "Sample 2," which stay in order (`"inOrder": true`). When a student retries a missed question, the right answer always moves to a different letter. The review keeps the order the student saw.
- **Light and dark mode:** a button at the top of every page. The site follows the device until a student picks a mode, then remembers it in that browser.
- **Microscope and lab:** Microscope practice, which has 4×, 10× and 40× objectives, focus knobs and a mechanical stage, showing the slide beside its flipped view, plus a guide to lab equipment and safety with picture practice. These stay out of the quizzes and topics.
- **Games:** Speed round (streaks pay double and triple), Food chain climb (three right in a row wins back a life), Save the plant (guess words to fill a window box with flowers) and Matching (longest run without a miss). Best scores are saved in the browser, and sound is off until a student turns it on. Students pick the chapters, and only the climb's answers count toward topics.
- **Progress:** scores by topic, weak spots and past quizzes. A topic becomes a weak spot after a missed question. It clears after two right answers in a row, or with **Clear all weak spots**, which keeps quizzes and scores. Students can also delete one quiz or clear everything.
- **Students page, for teachers only:** each student's scores, weak spots, activities and quizzes, plus the class's most common weak spots.

Without sign-in, progress stays in the browser the student uses. The Students page needs sign-in, so it isn't available yet.

### Crossword controls

| Key | What it does |
| --- | --- |
| Letters | Fill the square and move on, skipping filled squares. Skipping can be turned off under **More**. |
| Arrow keys | Turn to face that direction, then move |
| Space | Switch between across and down |
| Tab or Enter | Next clue. Add Shift for the previous one. |
| Backspace | Erase, or step back if the square is empty |
| Home, End | First or last square of the word |
| Esc | Leave the grid |

## How it works

The site is built with React and Vite and hosted on GitHub Pages. There is no server to run. Firebase handles sign-in (Authentication) and saved progress (Firestore).

| Where | What it holds |
| --- | --- |
| `src/data/` | Questions, study guides, vocab and skills. `ideas.json` groups questions that test the same idea, for "Practice a similar question" |
| `src/pages/` | Home, quiz, vocab quiz, crosswords, study guides, simulators, account and teacher pages |
| `src/parts/` | Pieces the pages share, such as questions, activities and charts |
| `src/store.jsx` | Keeps track of progress and decides where to save it |
| `src/cloud.js` | Everything that talks to Firebase |
| `src/analytics.js` | Google Analytics, which counts visits to each page of the live site |
| `src/firebase-config.js` | Firebase settings and the school's Microsoft tenant |
| `src/site.css` | Colors and layout |
| `shared/` | Grading, picking questions, finding weak spots, vocab quizzes, how crosswords behave and the calculator |
| `scripts/` | Lays out the crosswords |
| `tests/` | Automatic checks for grading, question picking, crosswords, the calculator and content |
| `firestore.rules` | Who can see and change saved work |
| `.github/workflows/pages.yml` | Tests, builds and publishes the site |

## Set it up

### 1. Put the site online

This is already done for this repository. These steps are for a new copy.

1. In this repository, open **Settings > Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Open the **Actions** tab, choose **Publish site**, then **Run workflow**.

From then on, every push to `main` tests and publishes the site. If a test fails, the live site stays as it was.

### 2. Turn on Microsoft sign-in

The site has no sign-in button until these steps are done.

1. **Add a web app in Firebase.** In the [Firebase console](https://console.firebase.google.com), open **Project settings > Your apps** and add one. Copy its `firebaseConfig`.
2. **Create the database.** Open **Firestore Database**, create it in **production mode**, paste all of `firestore.rules` into the **Rules** tab and publish.
3. **Ask school IT for a Microsoft Entra app registration.** It should be single-tenant, with the redirect address `https://YOUR-PROJECT.firebaseapp.com/__/auth/handler`. You need its client ID, client secret and tenant ID. IT may also need to approve the app for students.
4. **Turn on Microsoft in Firebase.** Under **Authentication > Sign-in method**, enable Microsoft and enter the client ID and secret. Leave the other sign-in methods off.
5. **Allow the site's address.** Under **Authentication > Settings > Authorized domains**, add `medusan31.github.io`.
6. **Connect the site.** In `src/firebase-config.js`, replace `null` with your `firebaseConfig` and `'common'` with your school's tenant ID. Push the change.

`firebaseConfig` is meant to be public. **Never put the client secret, a password or a service account key in this repository.**

### 3. Give yourself teacher access

1. Sign in on the site, open your account page and copy the ID under **Teacher setup**.
2. In Firestore, add a collection named `teachers`, then a document whose ID is the one you copied. It doesn't need any fields.
3. Reload the site. **Students** appears in the menu.

## Work on it

You need [Node.js](https://nodejs.org) 22.13 or newer.

```sh
npm install
npm run dev      # open the site on your computer
npm test         # run the automatic checks
npm run build    # make the finished site in dist/
```

To try sign-in without real accounts, install Java 21 or newer. Run `npm run emulators` in one terminal and `npm run dev:emulator` in another. Then open the site, open the browser console and enter `testSignIn('Ana')`. Nothing reaches the real Firebase project.

### Change the questions

Questions are in `src/data/questions.json`. This is a multiple-choice question:

```json
{
  "id": "atoms-1", "ch": 2, "skill": "atoms", "type": "mc", "level": "Apply",
  "q": "The question",
  "options": [
    { "text": "A wrong answer", "tempting": "Why it looks right", "wrong": "Why it isn't" },
    { "text": "The right answer", "correct": true, "why": "Why it's right" }
  ]
}
```

A question with `"type": "vocab"` is typed in. It has a list of accepted `answers`, a `why`, and a `confused` list of similar terms. A question with `"type": "order"` lists five `options` in the right order, lowest level first, each with a `value` to show, the `amount` in ppm and a `why`. A question with `"type": "match"` lists its `options` with the term in `left`, its match in `text` and a `why`. Every `skill` must be in `skills.json`. Don't reuse or change an `id`, because saved progress refers to it. Run `npm test` after editing.

### Change the vocab

Vocab is in `src/data/vocab.json`. A word with `"list": true` is on the class vocab list, and `"final": true` marks an extra word from the final study guide. Words from Chapters 1 to 5 without `list` are extra vocab, which students can turn on. Chapters 6 and 7 aren't on the list, so all of their words count.

Crossword clues update by themselves when you change a meaning. If you add, remove or rename a word, run `npm run crosswords` to lay out the puzzles again. No puzzle uses two words that mean the same thing, such as consumer and heterotroph. Laying them out again changes every ready-made puzzle, so letters students already typed won't line up. To replace just a word or two, edit `src/data/crosswords.json`, raise that puzzle's `v` and give the new entries the same number as `since`. Then students keep the rest of their letters.

## Privacy and limits

- Students can see and change only their own work. Teachers can see and delete every student's work.
- The site stores each student's name, school email, quiz results, vocab progress and study guide answers. Students can delete their saved work from their account page. Check your school's student data rules before using sign-in with a class.
- Google Analytics counts visits to each page and uses cookies to tell visitors apart. It isn't sent names, answers or scores, and its ad features are off. To change or remove it, edit `src/analytics.js`.
- This repository is public, so anyone can find the quiz answers in it. Scores are also worked out in the student's browser and could be faked. Use them to see who needs help, not as grades.
- Firebase's free plan has daily limits. If the site reaches one, saving stops until the next day, but no one is charged.
