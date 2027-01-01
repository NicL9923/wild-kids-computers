# Ages 3 to 5, and how the app teaches at every age

Code read at `b3bdbd2e`, 2026-12-31. I changed nothing and ran no app, build or tests. `E/` means `src/features/early-learning/activities/`. "L" is an activity's own difficulty level.

## 1. Bottom line

- **The app teaches kindly, but it checks performance in the moment, not memory.** Two clean rounds raise a level, even a minute apart. Only missed questions come back, only in 22 activities, and only if the child reopens that activity. Fix this first.
- **The Field Guide is the weakest teaching loop.** After two misses it repeats the explanation but never shows the answer. A finished check never returns.
- **Ages 3 to 5 math and letter sounds are well covered. Listening to a story, position words and counting past ten are not.** All three fit a spoken app.
- **`band-3-5` serves two different children.** A new 3-year-old meets 50 activities at once. An almost-6-year-old runs out of levels.
- **The adult is hidden.** The app has a good "try together" line for every activity, but only behind the parent gate. Current English guidance says children this age should not use screens alone.

## 2. Sources used

OPENED: I read the page or PDF, or the part noted. SEARCH: only search results support it. MEMORY: not checked.

### Frameworks

| Source                                                                                                                                                                                       | Edition and date                        | Status |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | ------ |
| [Head Start Early Learning Outcomes Framework (ELOF)](https://headstart.gov/sites/default/files/pdf/elof-ohs-framework.pdf), Office of Head Start                                            | 2015. No newer edition found            | OPENED |
| [EYFS statutory framework, group and school-based](https://assets.publishing.service.gov.uk/media/6a5f8e4fb00f3323bf1a23a1/EYFS_group_and_school_based_from_September_2026.pdf), DfE England | In force 1 September 2026               | OPENED |
| [Development Matters](https://www.gov.uk/government/publications/development-matters--2/development-matters), DfE                                                                            | Updated 4 September 2023, non-statutory | OPENED |
| [Screen use guidance](https://help-for-early-years-providers.education.gov.uk/health-and-wellbeing/screen-use), DfE                                                                          | Updated 7 September 2026                | OPENED |
| [Developmentally Appropriate Practice](https://www.naeyc.org/resources/position-statements/dap/principles), NAEYC                                                                            | 2020                                    | OPENED |
| [Computers in Montessori](https://montessori.org.au/node/17642), Montessori Australia                                                                                                        | Undated                                 | OPENED |
| [Letter on AI and technology](https://amshq.org/blog/early-childhood/2024-10-18-statement-on-ai-and-technology-an-open-letter/), American Montessori Society                                 | October 2024                            | OPENED |

The DfE screen page is under the Open Government Licence v3. NAEYC text is copyrighted and needs permission to reuse. Do not claim that any of these bodies endorses the app.

### Evidence on method

| Source                                                                                                                                                     | What it supports                                                                                                           | Status                                |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| [IES practice guide, 2007](https://ies.ed.gov/ncee/wwc/Docs/PracticeGuide/20072004.pdf)                                                                    | Spacing over weeks to months, worked examples, pictures with words: Moderate. Quizzes that re-expose content: Strong       | OPENED                                |
| [Mawson and Kang 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12189222/)                                                                                 | Classroom spacing, d = 0.54, 22 reports. Larger for older students                                                         | OPENED                                |
| [Vlach and Sandhofer 2012](https://pmc.ncbi.nlm.nih.gov/articles/PMC3399982/)                                                                              | 36 children aged 5 to 7 generalized better after spaced lessons                                                            | OPENED                                |
| [Kaldi et al. 2025](https://real.mtak.hu/223324/1/2025_Kaldi_Child_Development.pdf)                                                                        | Retrieval helped ages 5 to 6, d about 0.32, once they had learned enough first                                             | OPENED                                |
| [Van der Kleij et al. 2015](https://doi.org/10.3102/0034654314564881)                                                                                      | Feedback on a computer: explaining 0.49, giving the answer 0.32, right or wrong only 0.05. Smaller in primary school       | OPENED, abstract                      |
| [Fyfe and Rittle-Johnson 2016](https://eric.ed.gov/?id=EJ1086990)                                                                                          | Simple feedback helped children with no strategy and hurt those who had one                                                | OPENED, abstract                      |
| [Taylor et al. 2024](https://discovery.ucl.ac.uk/id/eprint/10199543/1/Taylor%20et%20al%202024.pdf)                                                         | An adult joining in, g = 0.20, 17 studies, ages 0 to 6                                                                     | OPENED, abstract                      |
| [Skene et al. 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9545698/)                                                                                     | Guided play beat direct instruction on early math, g = 0.24, and shape, g = 0.63. Most other outcomes showed no difference | OPENED, abstract                      |
| [Kim et al. 2021](https://files.eric.ed.gov/fulltext/EJ1323865.pdf)                                                                                        | Learning apps, +0.31 SD. Larger on researcher-made tests and narrow skills                                                 | OPENED, abstract                      |
| [Rohrer et al. 2020](https://www.gwern.net/doc/psychology/spaced-repetition/2019-rohrer.pdf)                                                               | Mixed math practice in 54 seventh-grade classes, 61% against 38% a month later                                             | OPENED, abstract                      |
| [Kassai et al. 2019](https://www.gwern.net/doc/dual-n-back/2019-kassai.pdf)                                                                                | Training one executive function did not convincingly improve others, 0.11, p = .11                                         | OPENED, abstract                      |
| [Bisra et al. 2018](https://www.gwern.net/doc/psychology/spaced-repetition/2018-bisra.pdf)                                                                 | Prompts to self-explain, g = 0.55, across mostly older learners                                                            | OPENED, abstract. Learner ages MEMORY |
| [EEF metacognition guidance](https://educationendowmentfoundation.org.uk/education-evidence/guidance-reports/metacognition), second edition, November 2025 | Plan, monitor, evaluate, taught within a subject                                                                           | OPENED, page only                     |
| [Lillard et al. 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12582262/)                                                                                  | Montessori preschool gains above 0.2 SD at the end of kindergarten. Classrooms, not screens                                | OPENED                                |

### Rechecking `docs/research.md`

| Line                        | Verdict                                                                                                                                                                                                                                                                   |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 18, four pillars            | **Holds.** [APS page for Hirsh-Pasek et al. 2015](https://www.psychologicalscience.org/publications/educational-apps.html) and [Meyer et al. 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8916741/), 124 apps. OPENED                                                   |
| 19, decoration hurts        | **Partly holds.** [Takacs et al. 2015](https://pmc.ncbi.nlm.nih.gov/articles/PMC4647204/) found that animation, music and sound matching the story helped a little. Interactive extras did not, even story-relevant ones. OPENED. Mayer: MEMORY                           |
| 27, dragging errors         | **Wrong paper, and possibly the wrong way round.** See section 4                                                                                                                                                                                                          |
| 28, larger targets          | **Holds, but "a lot" is too strong.** [Hourcade et al. report](https://drum.lib.umd.edu/items/f3e5dc45-7acc-40c6-8dfd-a258b9c0bc9b): size significantly affected accuracy for 4 and 5-year-olds. OPENED, abstract                                                         |
| 37, rewards                 | **Holds, with a missing caveat.** [Deci et al. 1999](https://depts.washington.edu/techdocs/papers/deciExtrinsicRewardsAndIntrinsicMotivation99.pdf): praise did not reliably help children, d = 0.11, not significant. This supports the app's plain finish lines. OPENED |
| 46, letter spacing and size | **Holds for spacing only.** [Marinus et al. 2016](https://eld.bl.uk/catalog/100034747231_0x000001) kept letter size constant. OPENED, abstract                                                                                                                            |

Two lines marked "checked" also need work. [Radesky et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC9206186/) on line 38 holds: only 20% of apps had no manipulative features (OPENED). On line 39, the [American Academy of Pediatrics announcement](https://www.healthychildren.org/English/news/Pages/creating-a-child-friendly-digital-world-AAP-releases-new-media-recommendations.aspx) places the statement in the February 2026 issue of _Pediatrics_ (OPENED).

## 3. Coverage table

### Ages 3 to 5 content

ELOF goals describe 60 months. EYFS early learning goals (ELGs) describe the end of reception, age 5 to 6. "DM" is Development Matters.

| Skill                                                | Expected                                    | What the app does today                                                          | Status                         |
| ---------------------------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------ |
| Count objects, say how many. P-MATH 3                | 10 by age 5                                 | `count-the-flowers` L1-5: 1 to 3, up to 4 to 8                                   | Partial                        |
| Say the counting order. P-MATH 1                     | To 20 by age 5                              | No activity                                                                      | Missing                        |
| See small amounts at once. P-MATH 2, ELG Number      | 5                                           | `quick-look` L1-4: dice patterns to 5                                            | Covered                        |
| Match numerals to amounts. P-MATH 5                  | 0 to 5                                      | `match-numeral-to-quantity` L1-5: 1 to 8, no zero                                | Partial                        |
| Compare amounts. P-MATH 4                            | 5 by age 5, 10 in the ELG                   | `more-or-fewer` L1-5: up to 10                                                   | Covered                        |
| Add and take away. P-MATH 6                          | Within 5                                    | `add-and-subtract` L1-4: totals to 6, with pictures                              | Covered                        |
| Patterns. P-MATH 7                                   | ABAB at 3 to 4, then extend                 | `what-comes-next` L1-4: AB, AAB, ABB, ABC. No "find the mistake", which DM lists | Partial                        |
| Order by size. P-MATH 8                              | 5 items                                     | `big-and-small` L1-5: up to 3                                                    | Partial                        |
| Shapes at any size or turn. P-MATH 9                 | Age 5                                       | `shape-sorter`, `shape-builder`. Report 01 covers the narrow shapes              | Partial                        |
| Position words. P-MATH 10                            | Age 5                                       | No activity in this band                                                         | Missing                        |
| Rhyme and first sounds. P-LIT 1                      | Age 5                                       | `rhyming-pairs` L1-3, `first-sound` L1-5                                         | Covered                        |
| Letter names and sounds. P-LIT 3                     | 18 capitals, 15 lowercase                   | `find-the-letter` lowercase only, `big-and-little-letters`, `letter-sounds`      | Partial                        |
| Blend and read words. ELG Word Reading               | End of reception, with at least 10 digraphs | `hear-it-blend-it` L1-4, `build-the-word` L1-4. No digraphs                      | Partial                        |
| Retell a story, answer questions. P-LIT 4, P-LIT 5   | Age 5                                       | No story to hear                                                                 | Missing                        |
| Two-step directions                                  | 36 to 48 months                             | Robot games plan steps. Nothing asks a child to hear two steps and do them       | Thin                           |
| Feelings and turn-taking. P-SE                       | All ages                                    | Field Guide lessons that end in a real task                                      | Partial, rightly               |
| Conversation, large movement, pencil grip, self-care | All ages                                    | Off-screen prompts only                                                          | Leave to real life             |
| Mouse and keyboard                                   | In none of these frameworks                 | 13 activities from `shell-buttons` to `type-your-name`                           | Covered, the app's own purpose |

Montessori sources are cautious here. Montessori Australia says computers are generally not found in classrooms for children under six. Do not describe the app as Montessori.

### How the app teaches

| Principle                     | What the app does today                                                                | Status  |
| ----------------------------- | -------------------------------------------------------------------------------------- | ------- |
| Adjust to the child           | `difficulty.ts:26-30`: up after two clean rounds, down after three slips               | Covered |
| Practice over days            | Missed questions only, in 8 activities at ages 3 to 5, 18 at 6 to 8 and 9 at 9 to 12   | Thin    |
| Mixed practice                | Each activity practices one goal alone                                                 | Missing |
| Feedback that explains        | Full explanation only after the last try, `useChoiceRound.ts:90-91`                    | Partial |
| Worked example, then fading   | `times-tables` does this well. Most other activities show the method only after misses | Partial |
| Child explains their thinking | `read-and-find-out` shows the reason. It never asks for it                             | Thin    |
| Adult joins in                | One line per activity, behind the parent gate                                          | Thin    |

### Does the difficulty model match the evidence?

**Partly. It is a sound way to choose the next round. It is not proof that a child has learned something.**

- I found no study that tests "two clean rounds" or "three slips". Treat both as reasonable estimates.
- A child who only guesses passes two three-choice rounds 1 time in 9. With four choices it is 1 in 16. The code already corrects for two choices, but not three.
- I ran the shipped rule on simulated children for one-question, pick-one rounds. They settled at about 57% to 71% right first time. That is a model, not data from children. NAEYC says children need to succeed much of the time, so check this with real play.
- **Does anything come back on a later day? Only sometimes.** A missed question is saved for the next visit, which can be five minutes later. One clean answer in a later visit removes it for good (`review.ts:75-78`).
- A question answered correctly is never scheduled again. After a month away, the child restarts at the same level (`difficulty.ts:59-66`).
- "Played lately" shows the newest activities, which works against spacing.

The data for a fix mostly exists. Each saved round has a time, and each activity keeps the days it was practiced (`schemas.ts:248-279`).

## 4. Errors or risks in current content

1. **`docs/research.md:27` cites the wrong paper.** Early drops come from a different 2007 paper by the same authors, ["Drag-and-drop errors in young children's use of the mouse"](https://academic.oup.com/iwc/article-abstract/19/2/257/698383) (SEARCH). One search summary of the [cited paper](https://doi.org/10.1016/j.compedu.2005.05.001) says dragging was faster with fewer errors than click-move-click. A second search could not confirm that. Read the full text before citing either. Hard rule 7 still stands, because offering both ways helps children who cannot hold a button down.
2. **`docs/research.md:19`, `:37`, `:39` and `:46` need the corrections in section 2.**
3. **`src/features/field-guide/FieldGuide.tsx:282-287` and `:331-339`:** after two misses the child hears the clue and reason again. No choice is removed or lit, so a child who cannot read gets only more talk. Choice rounds light the answer.
4. **`src/features/field-guide/FieldGuide.tsx:288-292`:** a lesson counts as complete after any number of misses, and nothing remembers that it was hard. The parent page then lists it as finished.
5. **`src/core/curriculum/catalog/strings.ts:531` and `:896`:** Earth's spin and reading three o'clock are hard for a new 3-year-old. Both suit age 5. Keep them, but show them later. This is my judgment, not a framework rule.
6. **`docs/decisions.md`, settings defaults:** there is no session limit by default. The DfE advises up to one hour a day at ages 2 to 5, less if possible, and no solo use. The app should ask the parent, not impose a limit.

**Claim to avoid:** do not say that memory, sudoku or maze games train general thinking skills. The evidence for transfer is weak.

## 5. Gaps worth filling, ranked

| #   | Band | What the child does                                                                                | Serves                  | Cost                | Extend                                                            |
| --- | ---- | -------------------------------------------------------------------------------------------------- | ----------------------- | ------------------- | ----------------------------------------------------------------- |
| 1   | All  | Meets a missed question again on a later day. It retires after clean answers on two different days | IES spacing             | M                   | `review.ts`, `schemas.ts`, `ActivityRun.tsx`                      |
| 2   | All  | In a Field Guide check, sees the answer light up after the second miss                             | Explaining feedback     | S                   | `FieldGuide.tsx`, `DoItStep.tsx`                                  |
| 3   | 3-5  | Hears "Try this with a grown-up" and one idea on the finish screen                                 | DfE co-use, Taylor 2024 | S, plus voice clips | `FinishScreen.tsx`, `together/strings.ts`                         |
| 4   | 3-5  | Hears a three-sentence story, then puts three pictures in order                                    | P-LIT 4, P-LIT 5        | M                   | New activity using the choice round and carry                     |
| 5   | 3-5  | Puts the bug under, behind or next to the box                                                      | P-MATH 10               | M                   | New mode, reusing scenes from `read-and-find-the-picture`         |
| 6   | 3-5  | Counts to 10 in rows, meets zero, orders four or five sizes                                        | P-MATH 3, 5, 8          | S                   | `count-the-flowers`, `match-numeral-to-quantity`, `big-and-small` |
| 7   | 6-12 | Warms up with one Field Guide question from an earlier week                                        | IES quizzes             | M                   | `journal.ts` already stores the day                               |
| 8   | 6-12 | Hears why on the first miss                                                                        | Van der Kleij 2015      | M                   | `useChoiceRound.ts`, then each activity's strings                 |
| 9   | 3-5  | Hears a number track count to 20 and finds the number that is missing                              | P-MATH 1, in part       | S to M              | `count-the-flowers` or `number-row`                               |
| 10  | 6-12 | Plays a short mixed set from three known activities                                                | Rohrer 2020             | L                   | New shared round source                                           |

For item 1, also turn on `review` in fact-like activities that lack it: `count-the-flowers`, `match-numeral-to-quantity`, `skip-counting`, `number-line`, `build-the-word` and `find-the-key`. That part is S, but check that each `questionKey` names a question the level can draw again.

Never show a "due" list or count. The review question should simply appear among the others.

## 6. How to teach it better

### Ages 3 to 5

- **Give new 3-year-olds a smaller first shelf.** Lead with about ten activities such as `wake-the-meadow`, `pop-the-seed-pods`, `color-match`, `animal-homes` and two-piece `jigsaw`. Keep the rest one press away. Ask the parent "just starting" or "ready for more". Store no birthday. Cost M.
- **Hand off at the end of play.** Let the existing "together" line follow "All done." The adult effect is small, but so is the cost.
- **Ask about session length during setup.** Offer the existing choices, with "off" still available. Cost S.
- **Keep review light.** Retrieval helps at 5 to 6 only after enough learning. Bring back one old question per visit, early, with the answer shown after a miss.
- **Extend `still` hints beyond computer skills.** A silent child in `letter-sounds` gets no repeat today. Start with the choice rounds. Cost S to M.

What to leave to a grown-up, with one spoken hand-off each:

| Leave to real life       | Hand-off                             |
| ------------------------ | ------------------------------------ |
| Conversation             | "Tell someone about your picture."   |
| Real objects             | "Find five spoons and count them."   |
| Large and small movement | "Draw a big circle with chalk."      |
| Sharing and feelings     | "Take turns choosing the next game." |

### Ages 6 to 8

- **Show one solved example before a new kind of problem.** Start with `big-sums`, `tens-and-ones` and `share-it-out`. Then fade the help, as `times-tables` does.
- **Explain the first miss in one short line.** Name what the child did, then give the next step. Keep the full explanation for the last try.
- **After a right answer that followed a miss, say why it is right.** Today a lucky second pick hears the answer but often not the reason.
- **Mix only what is already known.** The strongest mixed-practice study used 12 and 13-year-olds, so test this small.

### Ages 9 to 12

- **Ask for a prediction before the reveal.** In robot puzzles, the child marks where the robot will stop, then runs it.
- **Ask "How do you know?" with two or three reasons to choose from.** Start in `read-and-find-out`, `fractions` and the online safety lessons. No typing is needed. Keep it optional and occasional.
- **Add one plan question and one look-back question to projects.** Examples: "What will you try first?" and "What would you change?" Do not score or save the answer.
- **After a long break, start one level lower.** The saved round times make this S.

### Right already. Do not touch

- No timers, rewards or scores, and plain finish lines that do not judge.
- Naming the wrong pick, then setting it aside.
- The extra clean rounds needed when there are only two choices.
- `quick-look` letting the child cover and uncover the dots.
- The picture-to-fact fading in `times-tables`.
- Keeping look-alike letters until L5 in `find-the-letter`.
- Click and drag both offered everywhere.
- Safety lessons that always treat showing a grown-up as a right choice.
- Two equal choices on the finish screen, and "facts, never scores" for parents.

## 7. Advanced path

Report 06 designs how levels continue past a band. This section covers only ages 3 to 5 and method.

| Ready when the child                            | Next step                                               |
| ----------------------------------------------- | ------------------------------------------------------- |
| Counts 8 scattered things on two different days | Ten in rows, then teen numbers as ten and some more     |
| Finds sums to 6 with pictures                   | `make-ten`, then totals to 10 with pictures still shown |
| Blends four sounds by ear                       | First digraphs in `hear-it-blend-it` L5                 |
| Finishes ABC patterns                           | Find the mistake, then patterns that grow               |
| Plans four robot arrows                         | Fix a broken plan                                       |

- **Use two clean days, not two clean rounds, as the sign of readiness.** This also stops a lucky run from opening harder work.
- **Separate thinking from hands and reading.** A 4-year-old who thinks ahead still needs large targets, full speech and answers to press. Raise the quantity or the number of steps before adding print.
- **For ages 9 to 12, add depth when levels run out.** Ask the child to predict, explain or build a puzzle for someone else.
- **Offer it quietly.** Never label the child or the level.

## 8. Out of scope, and what I could not verify

**Out of scope**

- Speaking and pronunciation checks, which would need a microphone.
- Pencil grip, scissors, hygiene practice, group singing and pretend play.
- Developmental screening or any claim that a child is on track.

**Not verified**

- The full text of both Donker and Reitsma papers. Publisher pages refused access.
- Mayer's coherence principle and the full American Academy of Pediatrics statement.
- Worked example effects in young children. [Barbieri et al. 2023](https://link.springer.com/article/10.1007/s10648-023-09745-1) report g = 0.48 for math, mostly with older students (SEARCH).
- Whether the EYFS update of 16 December 2026 changed anything. I read the September 2026 PDF.
- Any international Montessori screen statement newer than 2010.
- Line 45 of `docs/research.md`, on OpenDyslexic.
- How real children behave with any of this. No study here tested this app.
