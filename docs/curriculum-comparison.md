# Curriculum comparison and advanced learner plan

Research date: 2026-12-31. App version: commit `b3bdbd2e`, after release 0.5.0.

This is a snapshot of the app before the work it led to. Every phase of the build plan is in version 0.6.0, so gaps and line numbers below describe the older code.

This report compares everything the app teaches with the standards and curricula schools use. It says what to fix, what to add, how to teach each age better, and how a child who is ahead can keep going. The [build plan](curriculum-comparison/08-build-plan.md) turns it into work.

Seven Claude Opus 5.6 researchers at High effort each took one subject, read the source code for it, and opened the standards. Their full reports, with coverage tables and sources, are the [appendices](#appendices). This page merges them and settles the points where they disagreed. The researchers read code. Nobody ran the app, watched a child, or listened to the voice clips.

## The short version

1. **The computer lessons are the app's strongest subject.** Mouse, keyboard, and desktop skills go further than any framework we compared. Leave them alone.
2. **Ages 9 to 12 run out of room.** Most of their math sits at US grades 2 to 4. A child who makes no mistakes reaches the top of every one of their 49 round-based games in 8 rounds or fewer.
3. **Children who are ahead are held back by a setting, more than by missing content.** In 78 places a harder level already exists and the age band locks it. For ages 3 to 8, unlocking those levels is the best first step after the fixes.
4. **The app checks whether a child can do something now. It rarely checks whether they remember it.** Two clean rounds a minute apart raise a level, and only missed questions ever come back.
5. **The Field Guide is wide and shallow.** It has 112 lessons, and 98 of them are about 20 spoken words and a three-choice question. The capstones are not projects yet.
6. **Fifteen mistakes need fixing first.** The most serious are fire lessons that leave out getting low and the smoke alarm.

**Recommended order:** fix the mistakes, open the ceiling, raise the top for ages 9 to 12, strengthen early reading and math, then build real projects.

## What the app has today

| Area                | Ages 3-5 | Ages 6-8 | Ages 9-12 | Total   |
| ------------------- | -------- | -------- | --------- | ------- |
| Computer skills     | 13       | 18       | 8         | 25      |
| Toy desktop         | 5        | 26       | 23        | 27      |
| Early learning      | 28       | 40       | 21        | 48      |
| Robot painter       | 4        | 5        | 4         | 7       |
| **Activities**      | **50**   | **89**   | **56**    | **107** |
| Field Guide lessons | 36       | 40       | 36        | 112     |

An activity can serve more than one band, so the bands add up to more than the total. The paint studio is separate and serves every band. The [inventory](curriculum-comparison/00-inventory.md) lists every activity and lesson.

## How it compares

| Subject                                                                | Compared with                                                                                                                 | Verdict                              | Biggest gaps                                                                                                                                                        |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Computing](curriculum-comparison/03-computing.md)                     | CSTA 2026, England's current and draft curriculum, Teach Computing, ISTE, Common Sense, the OECD and EU AI literacy framework | **Strong.** Coding is split.         | Ages 3 to 8 get events and no `if`. Ages 9 to 12 get `if` and no events. No "otherwise", no comparison, no prediction. Nothing on healthy use or persuasive design. |
| [Math](curriculum-comparison/01-math.md)                               | Common Core, England's current and draft curriculum, Singapore, Learning Trajectories                                         | **Good to about grade 3, then thin** | Multi-digit multiplication, factors, area, angles, negatives, percent, unknowns. Word problems and measurement at every age.                                        |
| [Reading](curriculum-comparison/02-literacy.md)                        | Common Core, England's curriculum and phonics criteria, Core Knowledge Language Arts, US evidence guides                      | **Good parts, no path through them** | Small phonics steps, later vowel spellings, two-syllable words, any connected text for ages 6 to 8, any story to understand.                                        |
| [Science and health](curriculum-comparison/04-science-health.md)       | NGSS, England's current and draft curriculum, Core Knowledge, US health standards 2024                                        | **Accurate and thin**                | Plants, life cycles, food chains, seasons, weather. A meadow app teaches little about meadows.                                                                      |
| [Social studies, money, arts](curriculum-comparison/05-social-arts.md) | C3, Core Knowledge, US personal finance and arts standards, CASEL, PBLWorks, Montessori                                       | **Strong tools, weak lessons**       | Lessons never open books, moving pictures, or the robot. Calming down, talking about art, a world map, advertising.                                                 |
| [Ages 3 to 5](curriculum-comparison/07-early-and-method.md)            | Head Start, England's early years framework, NAEYC, Montessori                                                                | **Math and letter sounds covered**   | Listening to a story, position words, counting aloud past ten.                                                                                                      |

England published a full draft curriculum on 30 November 2026. The consultation closes 7 February 2027, the final text is due in summer 2027, and schools teach it from September 2028. Do not build to its exact wording yet.

## Fix these first

The parent session read the code behind every row marked "Yes". An independent reviewer then confirmed all 15.

| #   | Problem                                                                                                                                                                      | Where                                                                          | Fix                                                                                                                                               | Rechecked |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| 1   | Fire lessons leave out getting low under smoke, the sound of a smoke alarm, and what to do when you cannot get out.                                                          | `src/core/curriculum/catalog/strings.ts:1926`, `:1960`                         | Add all three. A trapped child calls the emergency number.                                                                                        | Yes       |
| 2   | First aid for a scrape never says to stop the bleeding or pat the skin dry.                                                                                                  | `strings.ts:1015`                                                              | Stop bleeding before cleaning. Pat dry before covering.                                                                                           | Yes       |
| 3   | `read-and-find-the-picture` can be won without reading. Each wrong picture changes one thing about the right one, so the right picture is the one most like the others.      | `src/features/early-learning/activities/read-and-find-the-picture/level.ts:87` | With four pictures, use a 2 by 2 grid over any two features, such as animal and position. With three, change only one feature. Add a test for it. | Yes       |
| 4   | "Save for later" prices a kite at $5, then needs an answer that only fits $6. Two researchers found this separately.                                                         | `strings.ts:764`                                                               | State one price.                                                                                                                                  | Yes       |
| 5   | "Gravity and orbits" asks which ball lands first and never answers. A light ball slowed by air can teach the wrong idea.                                                     | `strings.ts:592`                                                               | Give the answer, or use a task about orbits.                                                                                                      | Yes       |
| 6   | Robot puzzles that ask for a fix say "One block is not right." In the swapped arrows puzzle, two are out of place.                                                           | `src/features/robot-painter/strings.ts:91`                                     | Give that puzzle its own line.                                                                                                                    | Yes       |
| 7   | One game says "trade ten ones" and the harder one says "borrow a ten".                                                                                                       | `big-sums/strings.ts:21`                                                       | Say "trade" in both.                                                                                                                              | Yes       |
| 8   | Every shape has one form. The triangle always sits on its base.                                                                                                              | `shape-sorter/level.ts:34`, `shapes/shapes.ts:60`                              | Turn and vary shapes. Add near misses.                                                                                                            | Yes       |
| 9   | After two misses in a Field Guide check, no answer lights up. The child hears more talk.                                                                                     | `src/features/field-guide/FieldGuide.tsx:282`                                  | Light the answer, as other games do.                                                                                                              | Yes       |
| 10  | Rabbits live only in burrows. The cottontail most US children see does not dig one.                                                                                          | `animal-homes/homes.ts:52`                                                     | Use another animal, or name the kind of rabbit.                                                                                                   | Yes       |
| 11  | `count-it-and-chart-it` offers four levels to ages 6 to 8 and to 9 to 12, and only two differ in each.                                                                       | `toy-desktop/lessons/count-it-and-chart-it/level.ts:88`                        | Add real steps.                                                                                                                                   | Yes       |
| 12  | `robot-new-pictures` offers levels 1 to 10 to ages 3 to 5 and to 6 to 8, and only three differ in each.                                                                      | `robot-painter/engine/randomPuzzle.ts:68`                                      | Offer three, or add steps between.                                                                                                                | Yes       |
| 13  | A 7-year-old whose parent opens `find-it` stops hearing names, because speech follows the game's band and not the child's. Six other toy desktop lessons have the same rule. | `toy-desktop/desktop/ToyDesktop.tsx:369`                                       | Follow the child's own band in all seven.                                                                                                         | Yes       |
| 14  | 90 of 131 sight words are explained by letter names after a miss, even words that sound out.                                                                                 | `sight-words/SightWordsActivity.tsx:30`                                        | Sound them out and mark the odd part.                                                                                                             | Yes       |
| 15  | US wording: "in America" for 911, seven continents as the only count, miles, and the dollar sign as the sign for real money.                                                 | [Appendix 5, section 4](curriculum-comparison/05-social-arts.md)               | Reword before any Field Guide translation.                                                                                                        | No        |

`docs/research.md` cited the wrong mouse study and stated five findings too strongly or without a clear date. Those lines are corrected. [Appendix 7](curriculum-comparison/07-early-and-method.md) has the details.

## How to teach it better

### Every age

- **Bring questions back on another day.** A missed question should retire after clean answers on two different days. Today one clean answer on a later visit clears it, and that visit can be five minutes later. The US evidence guide on study supports spacing over weeks, and rates that evidence moderate. The question simply appears among the others. Never show a list of what is due.
- **Ask "what will happen?" before showing it.** The robot, the science lessons, and the sorter all suit this. A wrong prediction just runs.
- **Explain sooner.** From age 6, the first miss should get one short line about what went wrong.
- **Treat a clean streak as a good guess about the next round, and never as proof.** With three choices, a child who only guesses passes two rounds 1 time in 9.

### Ages 3 to 5

- **Treat the band as two children.** A new 3-year-old meets 50 activities at once. Lead with about ten and keep the rest one press away. Ask the parent "just starting" or "ready for more".
- **Add what a talking app does well:** a three-sentence story followed by pictures to put in order, position words such as under and behind, and counting to 20.
- **Bring in the grown-up.** Every activity already has a "try together" line, and it sits behind the parent gate. Say it on the finish screen. England's early years guidance says children this age should not use screens alone.
- **Use pairs of pictures, then place or order steps.** Drop three-choice questions for this age where a "Do it" step fits.
- **Leave to real life:** conversation, pencil grip, big movement, sharing, and pouring. One spoken hand-off each is enough.

### Ages 6 to 8

- **Teach one spelling, then read it in words, then a sentence, then a story.** One shared phonics table should drive every letter game, with a test that rejects words that use spellings not yet taught.
- **Show blocks and digits together.** `big-sums` has digits only. Fade the blocks as the child succeeds.
- **Use one picture for each kind of word problem:** joining, part and whole, comparing. Ask for the missing part as well as the total. Do not teach key words.
- **Show one solved example before a new kind of problem,** then fade the help. `times-tables` already does this well.
- **Use wrong answers children believe.** "Plants eat soil" teaches more than "a tooth pulls the bone".

### Ages 9 to 12

- **Ask "how do you know?"** Offer two or three reasons to choose from. Start in `read-and-find-out`, fractions, and the online safety lessons.
- **Give evidence that conflicts.** In `is-it-real`, all the clues point the same way, so the grown-up clue alone wins. Real checking means weighing sources that disagree.
- **Use number lines and rectangles as the main math pictures.** One rectangle carries multiplication, area, and fractions.
- **Follow one coding pattern:** predict, run, explain one block, change it, make your own. The main study of this pattern covers ages 11 to 14, so treat it as promising for younger children.
- **Ask for a second version.** Art, writing, and projects should each ask what the child would change.

### A Field Guide lesson that grows with age

|                | Today, all ages                  | Ages 3-5                           | Ages 6-8                   | Ages 9-12                              |
| -------------- | -------------------------------- | ---------------------------------- | -------------------------- | -------------------------------------- |
| Steps          | Hear, check, try at home         | Compare two pictures, do, hear why | Predict, see, explain, try | Question, evidence, claim, reason, try |
| Words in total | About 60                         | About 60                           | 80 to 100                  | 120 to 160                             |
| Check          | Three choices, sometimes "Do it" | "Do it" only                       | One prediction, one check  | Pick a claim, then its evidence        |

Lessons grow by adding short steps. The word limit for each step stays. These numbers are the researcher's judgment and need testing with children.

### Real projects

PBLWorks lists seven parts of a good project. The 29 milestone and capstone lessons meet two or three. Rename the short ones "Try it at home", and build a few real ones from tools the app already has:

| Project                       | Band | Uses                        |
| ----------------------------- | ---- | --------------------------- |
| My picture story              | 3-5  | Paint, books                |
| Make it move                  | 3-5  | Paint, moving pictures      |
| Field book of my place        | 6-8  | Paint, books, print         |
| Robot art show                | 6-8  | Robot, paint                |
| A tiny shop that works        | 9-12 | Paint, toy table and chart  |
| Explain it to someone younger | 9-12 | Storyboard, moving pictures |

Each needs a question, more than one sitting, saved work to return to, and one prompt to improve it.

## Children who are ahead

### What stops them today

One age band on the profile sets the look, the button size, the speech, the difficulty range, and which content appears. That creates three walls:

1. **Inside a game.** A game that serves the child's band stops at that band's top level. A parent cannot lift it. A 5-year-old who adds stays at totals up to 6.
2. **In the Field Guide.** Lessons show for the child's own band only, and a parent cannot open one.
3. **At the top.** Ages 9 to 12 have no band above them.

A parent can open a game from another band. That works well and keeps the child's button size, but it only helps with games the child's band does not have. Raising the whole band raises every subject, shrinks the buttons, and hides the younger lessons.

### The plan

**Age keeps setting how the app looks and sounds. Readiness sets how far each subject goes.**

- **Games grow in place.** When a child is secure at the top of their range, the next band's levels follow. Nothing on screen announces it.
- **One quiet tile offers something new.** When a child has mastered what a game depends on, that game appears at the end of its group. It says "Here is something new. You can go back any time." only when pointed at. It never glows, counts, or reminds.
- **Field Guide topics grow too.** When a child finishes a topic, the next band's lessons appear after it.
- **Going back down is automatic and silent.** Three slips in a round lower the level, as today.
- **A parent chooses for each subject:** Keep to their age, Grow when ready, or Start ahead.
- **Nobody is labeled.** The words gifted and advanced appear nowhere in the app, and one rule applies to every child. Research shows that relying on adults to nominate children misses many who are ready.

### Why most of it is affordable

We ran every level generator at 40 seeds for each level two neighboring bands share. A second script written by the parent session gave the same numbers.

| Steps from one band to the next                         | Count  |
| ------------------------------------------------------- | ------ |
| Same levels in both bands, so difficulty can continue   | 66     |
| No shared levels, but one ends where the next begins    | 2      |
| Different content by band, so growth needs its own work | 13     |
| **Total**                                               | **81** |

In 78 of the 81, the next band reaches higher levels.

**Same levels does not mean no work.** The independent review found three costs this count hides:

- **Some pointer games shrink their targets as levels rise.** `follow-the-trail` narrows its path from 95 to 65 units. That is too fine for a 4-year-old's hands. It, `catch-the-fireflies`, and `pack-the-picnic` must stop at the child's own ceiling until their sizes follow the child's band.
- **About 66 places in the activity code check the band directly.** Each one needs a decision: does it mean the child's age or the level of the content?
- **Robot and typing sets save the furthest step reached, and not whether the last step was solved.** The app needs to record that before one set can lead to the next.

### When a child is ready

**Proposed rule:** of the last five rounds, all at the top level, at least four were clean, none was a struggle, and they span two different days. For two-choice rounds, seven of the last eight. The app already saves what this needs. The exact numbers are a proposal, and no child has tested them. A wrong call costs one hard round.

### What each child would get

| Child                           | Today                                                  | After the plan                                                                                                                                           |
| ------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Age 5, reads and adds           | Totals to 6. No game asks them to read a printed word. | Adding continues to written number sentences. Sight words are offered when letter sounds are secure. Buttons stay large, and everything is still spoken. |
| Age 7, ready for fractions      | Stops at naming halves, thirds, and fourths            | Continues past one whole, then compares fractions, then is offered equal fractions and decimals.                                                         |
| Age 11, has finished everything | Free play only                                         | New levels and new kinds of question. A setting cannot fix this one.                                                                                     |

### Deeper, as well as faster

Growing in place brings the next thing sooner. It does not go deeper. Three round types do, and they work in games that already exist:

1. **Find every way.** Find all the pairs that make ten.
2. **Find the slip.** One step in a worked answer is wrong.
3. **Make one for someone.** Build a maze, a pattern, or a robot picture that another person solves. The app checks that it can be solved.

### Limits to keep

- **Safety games never appear on their own.** Skill with sums does not make a child ready for lessons about strangers. Six safety and web games and eight Field Guide topics stay for a parent to open.
- **Hands and reading stay matched to the child.** The app never offers a 3 to 5 child a game that needs typing, double-click, right-click, scroll, or zoom.
- **Strong thinking can sit beside weak typing, reading, or attention.** Readiness is per subject, so slow typing never blocks math.

The full design, with data model, saved-data migration, tests, and rule check, is in [appendix 6](curriculum-comparison/06-advanced.md). Its last section holds the corrections from review, and those win where the two differ.

## Build plan

S means new data or levels in an existing activity. M means one new mode or activity. L means a new shared system or several activities. Every new line of speech needs a voice clip, and areas already in Spanish need the Spanish line too.

### Phase 1. Fix and tighten

- The 15 fixes above. S to M.
- `robot-new-pictures` for ages 9 to 12, with turns and nested loops. S.
- Scrambled robot programs to put in order. S.
- `number-line` to 1,000 and below zero, `decimals-on-the-line` with "which is larger", and `count-it-and-chart-it` with "how many more". S each.
- More examples in `teach-the-sorter`, and clues that conflict in `is-it-real`. S each.
- The "try together" line on the finish screen for ages 3 to 5. S.

### Phase 2. Room to grow

- Two separate types, one for the look band and one for the content band, so passing the wrong one does not compile. Sort every direct band check into one or the other. M to L.
- Levels that grow in place, with the readiness rule. M.
- Missed questions that return on a later day. M.
- The parent's three choices for each subject. M.
- The "something new" tile, then Field Guide topics that grow. M, then S.

Growth and later-day review both change the saved progress document. Make both changes in one migration, and cover backups and the saved files from past releases. Check opened games at the child's button size on a phone, on a split iPad, and at 1024 by 640.

### Phase 3. A higher top for ages 9 to 12

- **Math.** Split a rectangle to solve 23 × 14, find a missing factor, add and compare fractions, name points on axes from zero, scale a recipe, find percents. M each.
- **Coding.** Events for ages 9 to 12 and a first `if` for 6 to 8, then "otherwise" and "repeat until", then predict before run. M each.
- **Reading.** Longer texts, two texts that disagree, long words split into parts, Greek and Latin roots. M.
- **Data and media.** A real data question from start to finish, how suggestions work, and what makes it hard to stop watching. M each.

### Phase 4. Stronger foundations for ages 3 to 8

- **Reading.** The shared phonics table, a game that picks which spoken word matches the print, short stories in taught spellings, and the missing vowel patterns. M each. The table comes first.
- **Math.** Story problems with a missing part, blocks beside the digits in `big-sums`, and measuring with units. M each.
- **Ages 3 to 5.** Listen to a story and order the pictures, position words, and count to 20. M, M, S.
- **Nature.** Why each animal lives where it does, life cycles, meadow weather charts, and a food chain. S to M each.
- **Typing.** A home-row bridge for ages 6 to 8, with no speed goal. M.

### Phase 5. Real projects and deeper play

- The six projects, the growing Field Guide lesson format, and the three deeper round types. L together.
- A fair-test bench for plants, where the child changes one thing. M to L.

**If you do only three things:** fix the safety lessons, let games grow past the band, and bring missed questions back on another day.

## Where the researchers disagreed

| Question                                                                                                                                                                       | Settled as                                                         | Why                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Should a child with no slips climb after one clean round? The advanced plan says yes, to skip what they know. The teaching report warns that short clean streaks prove little. | Hold it until later-day review ships.                              | Guessing passes one three-choice round 1 time in 3.                                                                     |
| Should science get its own Field Guide topic?                                                                                                                                  | No. Keep the 18 topics.                                            | You froze the list on 2026-12-22. Sorting, ordering, and testing games also suit nature better than more short lessons. |
| Should history get one?                                                                                                                                                        | No. Add "then and now" lessons about computers to existing topics. | It fits the app's promise and avoids one country's story.                                                               |
| How does a child reach harder content? Four reports proposed four different tiles or switches.                                                                                 | One design, from appendix 6.                                       | Several entry points would confuse children and parents.                                                                |

## Leave these out

- Timed fact drills. The US math intervention guide rates timed practice as strong evidence, and hard rule 4 still wins. Use untimed recall that returns on later days.
- Scores, reading levels, placement tests, and any claim to find gifted children.
- Claims that memory or puzzle games improve general thinking. The evidence for transfer is weak.
- Speech checking, live AI chat, real search, and real messaging.
- Long division drills, circuits, genetics, and national civics.
- A new subject for every gap. This is a computer learning app that also teaches other things.

**Already right, so do not touch:** no timers or rewards, plain finish lines, a second path for every drag, showing a grown-up as a right answer in safety lessons, `quick-look` letting the child cover the dots, and `times-tables` fading from pictures to facts.

## What was decided

Nicolas answered on 2026-12-31. The [build plan](curriculum-comparison/08-build-plan.md) carries these out.

1. **"Grow when ready" is on for every child.** Age-restricted content, such as some anatomy, always stays restricted by age.
2. **A 3 to 5 child who has shown they can read may be offered reading games.** This includes `sight-words`, where the child picks from silent printed words. The games stay optional and keep replay.
3. **A child may open a "something new" game without a grown-up.** Safety games stay with the parent.
4. **The app does not stop at 12.** Content for high-school ages starts with life prep: money, taxes, running a household, and paths after school.
5. **Every phase gets built.**
6. **Parents can hide whole modules** for each child.

## How far to trust this

- **Reviewed independently:** Gemini 4 Neon at High effort checked the code claims and opened the main outside sources. The ones it opened held up. Its corrections are included, and nobody has reviewed the corrected version.
- **High confidence:** what the app contains, the 15 fixes, the ceilings, and the 81-step comparison. These come from the code.
- **Medium confidence:** the gaps against standards. Researchers opened the standards, but some were read in part, and England's are changing.
- **Low confidence:** exact thresholds, word counts, and the first shelf of ten games. These are judgment and need children.
- **Evidence limits:** most studies cover classrooms with a teacher. Do not promise the same results from an app. Evidence that acceleration helps comes from schools and selected students.
- **Not opened:** several sites blocked us, including Khan Academy's help pages and some CDC pages. Many studies were read as abstracts. Each appendix marks its sources as opened, search only, or from memory.

**Licences.** Common Core, NGSS, CSTA, ISTE, Core Knowledge, and the health and arts standards limit reuse in different ways, and several do not fit the app's asset rules. Use them to plan. Copy no text, word lists, or lessons. Do not say the app is aligned with, validated by, or endorsed by any of them.

## Appendices

These are the researchers' reports, corrected where the review found an error. Line numbers match commit `b3bdbd2e`.

| Report                                                                             | Covers                                                            |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| [Inventory](curriculum-comparison/00-inventory.md)                                 | Every activity with its level range, and every Field Guide lesson |
| [1. Math](curriculum-comparison/01-math.md)                                        | Number, shapes, patterns, logic, time, charts                     |
| [2. Reading and language](curriculum-comparison/02-literacy.md)                    | Phonics, reading, spelling, writing                               |
| [3. Computing](curriculum-comparison/03-computing.md)                              | Computer skills, safety, coding, data, AI                         |
| [4. Science and health](curriculum-comparison/04-science-health.md)                | Nature, space, body, safety, lesson format                        |
| [5. Social studies, money, and arts](curriculum-comparison/05-social-arts.md)      | Civics, geography, money, feelings, art, music, projects          |
| [6. Advanced learners](curriculum-comparison/06-advanced.md)                       | The full design for children who are ahead                        |
| [7. Ages 3 to 5 and teaching method](curriculum-comparison/07-early-and-method.md) | Early childhood, feedback, review, difficulty                     |
| [8. Build plan](curriculum-comparison/08-build-plan.md)                            | Decisions, rules, work packages                                   |
