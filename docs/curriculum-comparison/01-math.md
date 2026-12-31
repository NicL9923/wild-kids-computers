# Math, shapes, patterns and logic

`E/` means `src/features/early-learning/activities/`. "L" is the activity's own difficulty level. I read code only. I did not run the app, a build or tests.

## 1. Bottom line

- **The oldest band stops too low.** Most content for ages 9 to 12 sits at US grades 2 to 4. There is no multi-digit multiplication, factors, area, angles, negative numbers, percent or unknowns, and almost no fraction arithmetic or ratio.
- **Every band lacks word problems with structure, and measurement with units.** The app only asks for the result of a sum. It never asks for a missing part, a difference or a starting number.
- **Pictures drop out where they matter most.** `add-and-subtract` moves from things to symbols well. `big-sums`, the hardest place value task, shows digits only.
- **One lesson contradicts itself.** The "Save for later" story and its task use different kite prices without saying so. Shapes appear in only one form each, which teaches the wrong idea of a triangle.
- **An advanced child hits a wall.** Levels are locked to the age band. Best first steps are new number line levels, story problems, block pictures in `big-sums`, then levels that continue past the band.

## 2. Sources used

| Source                                                                                                                                                                                                                       | Edition and date                                                             | Status                              |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------- |
| [CCSS-M](https://learning.ccsso.org/wp-content/uploads/2022/11/Math_Standards1.pdf), CCSSO and NGA                                                                                                                           | 2010                                                                         | OPENED. Licence page failed to load |
| [England maths programmes of study](https://www.gov.uk/government/publications/national-curriculum-in-england-mathematics-programmes-of-study/national-curriculum-in-england-mathematics-programmes-of-study), DfE           | 2013, page updated September 2021. In force                                  | OPENED                              |
| [England draft programmes of study](https://consult.education.gov.uk/curriculum-strategy/education-for-all-a-national-curriculum/supporting_documents/accessible-versions-national-curriculum-programmes-of-studyzip), DfE   | November 2026 draft                                                          | OPENED, primary years               |
| [England consultation document](https://assets.publishing.service.gov.uk/media/6b0aa0c31467fac8f01bd88e/Consultation_document_-_Education_for_all_-_a_national_curriculum_with_ambition_for_every_child_accessible.pdf), DfE | Closes 7 February 2027, final text summer 2027, teaching from September 2028 | OPENED                              |
| [Singapore Primary Mathematics Syllabus P1 to P6](https://www.moe.gov.sg/media/files/primary/2021%20Primary%20Mathematics%20Syllabus%20P1%20to%20P6%20Updated%20October%202025.pdf), MOE                                     | 2021, updated October 2025, covers P6 from 2026                              | OPENED                              |
| [MOE article on the P6 maths paper](https://www.moe.gov.sg/news/edtalks/is-the-psle-mathematics-paper-so-difficult)                                                                                                          | Undated here                                                                 | OPENED                              |
| [Learning Trajectories](https://www.learningtrajectories.org/math/learning-trajectories), Clements and Sarama                                                                                                                | Live site, birth to grade 3                                                  | OPENED                              |
| [WWC intervention guide](https://ies.ed.gov/ncee/WWC/Docs/PracticeGuide/WWC2021006-Math-PG.pdf), IES                                                                                                                         | March 2021                                                                   | OPENED                              |
| [WWC early math guide](https://ies.ed.gov/ncee/wwc/Docs/PracticeGuide/early_math_pg_111313.pdf), IES                                                                                                                         | November 2013                                                                | OPENED                              |
| [WWC fractions guide](https://ies.ed.gov/ncee/wwc/Docs/PracticeGuide/fractions_pg_093010.pdf), IES                                                                                                                           | 2010                                                                         | OPENED                              |

**Licences.** Learning Trajectories is all rights reserved. Singapore allows whole-document, personal, non-commercial copies only. Use both as references and copy no text. The England draft framework is under the Open Government Licence v3.

**The England draft matters.** It starts fractions in Year 3 instead of Year 1, and moves fraction multiplication and formal algebra to secondary school. The 2013 text still applies, so do not remove content because of a draft.

## 3. Coverage

"ENG" is the 2013 England text, "draft" is November 2026, and "SG" is Singapore. Codes are CCSS.

| Skill and standard                                        | Expected                  | App today                                                           | Status                           |
| --------------------------------------------------------- | ------------------------- | ------------------------------------------------------------------- | -------------------------------- |
| Counting objects, K.CC.4, K.CC.5                          | K                         | `count-the-flowers`, 1 to 20                                        | Covered                          |
| Seeing small amounts, Learning Trajectories               | 3 to 7                    | `quick-look`, 1 to 10, fixed dice and ten-frame layouts             | Partial                          |
| Comparing groups, K.CC.6                                  | K                         | `more-or-fewer`, up to 10. Never asks about equal groups            | Partial                          |
| Comparing numerals with symbols, K.CC.7, 1.NBT.3, 2.NBT.4 | K to 2                    | None                                                                | Missing                          |
| Pairs that make ten, K.OA.4                               | K                         | `make-ten`                                                          | Covered                          |
| Add and subtract within 20, 1.OA.6                        | 1                         | `add-and-subtract` L1-10                                            | Covered                          |
| Word problems, unknown in any position, 1.OA.1, 2.OA.1    | 1 to 2                    | Result unknown only                                                 | Thin                             |
| Meaning of the equal sign, 1.OA.7                         | 1                         | None                                                                | Missing                          |
| Tens and ones, 1.NBT.2                                    | 1                         | `tens-and-ones`, 11 to 99                                           | Covered                          |
| Hundreds, 2.NBT.1                                         | 2                         | Digits in `big-sums` only                                           | Thin                             |
| Add and subtract within 1,000, 2.NBT.7, 3.NBT.2           | 2 to 3                    | `big-sums`. Ages 6-8 stop before two-digit subtraction with a trade | Partial                          |
| Skip counting, 2.NBT.2                                    | 2                         | `skip-counting`, by 2, 5 and 10, to 100                             | Partial                          |
| Tables, 3.OA.7                                            | 3. ENG: 12 × 12 in Year 4 | `times-tables`, to 10 × 10                                          | Covered to 10                    |
| Unknown factor, 3.OA.4, 3.OA.6                            | 3                         | None                                                                | Missing                          |
| Two meanings of division, 3.OA.2                          | 3                         | `share-it-out` shares into groups. It never asks how many groups    | Partial                          |
| Rounding and larger numbers, 3.NBT.1, 4.NBT.2             | 3 to 4                    | `number-line` stops at 100                                          | Missing                          |
| Factors and primes, 4.OA.4                                | 4                         | None                                                                | Missing                          |
| Multi-digit × and ÷, 4.NBT.5, 4.NBT.6                     | 4                         | None                                                                | Missing                          |
| Order of operations, 5.OA.1                               | 5                         | None                                                                | Missing                          |
| Fractions as parts, 2.G.3, 3.NF.1                         | 2 to 3                    | `fractions`                                                         | Covered                          |
| Fractions on a line, 3.NF.2                               | 3                         | `fractions-on-the-line`, to 2                                       | Covered                          |
| Equivalent fractions, 3.NF.3, 4.NF.1                      | 3 to 4                    | `same-amount`, to twelfths                                          | Covered                          |
| Comparing fractions, 4.NF.2                               | 4                         | L7 of `fractions-on-the-line`, both lines visible                   | Partial                          |
| Fraction arithmetic, 4.NF.3, 5.NF.1, 5.NF.4               | 4 to 5                    | One half plus half recipe lesson                                    | Thin                             |
| Decimals, 4.NF.6                                          | 4                         | `decimals-on-the-line`, tenths and hundredths                       | Covered                          |
| Comparing and calculating decimals, 4.NF.7, 5.NBT.7       | 4 to 5                    | None                                                                | Missing                          |
| Ratio and percent, 6.RP.1, 6.RP.3                         | 6. SG: percent in P5      | One 3 × 2 map scale lesson                                          | Thin                             |
| Negative numbers, 6.NS.5, 6.NS.6                          | 6. ENG: Year 4            | None                                                                | Missing                          |
| Repeating patterns                                        | 3 to 6                    | `what-comes-next` L1-7                                              | Covered                          |
| Rules and number patterns, 4.OA.5, 5.OA.3                 | 4 to 5                    | `what-comes-next` L8-10, next term only                             | Partial                          |
| Expressions and unknowns, 6.EE.2, 6.EE.7                  | 6                         | None                                                                | Missing                          |
| Shapes in any orientation, K.G.2, 1.G.1                   | K to 1                    | `shape-sorter`, one fixed form each                                 | Partial                          |
| Sides, corners and classes, 2.G.1, 3.G.1, 4.G.2           | 2 to 4                    | None                                                                | Missing                          |
| 3D shapes, K.G.3                                          | K                         | None                                                                | Missing                          |
| Composing shapes, K.G.6, 1.G.2                            | K to 1                    | `shape-builder`, 2 to 4 pieces, no turning                          | Partial                          |
| Symmetry, 4.G.3                                           | 4                         | `mirror-symmetry`, grids to 10 × 10                                 | Covered                          |
| Coordinates, 5.G.1                                        | 5. ENG: Year 4            | `find-the-spot`, names squares, not points                          | Partial                          |
| Angles, 4.MD.5, 4.MD.6                                    | 4                         | None                                                                | Missing                          |
| Comparing size, K.MD.2                                    | K                         | `big-and-small`, whole-picture size only                            | Partial                          |
| Length with units, 1.MD.2, 2.MD.1                         | 1 to 2                    | None                                                                | Missing                          |
| Area, perimeter and volume, 3.MD.7, 3.MD.8, 5.MD.5        | 3 to 5                    | None                                                                | Missing                          |
| Telling time, 1.MD.3, 2.MD.7, 3.MD.1                      | 1 to 3                    | `tell-the-time`, hours to minutes, plus "in N minutes"              | Covered                          |
| Time between two clocks, a.m. and p.m., 24-hour           | 2 to 4                    | None                                                                | Missing                          |
| Coins and bills, 2.MD.8                                   | 2                         | Whole dollars in Field Guide lessons                                | Thin                             |
| Graphs, 1.MD.4, 2.MD.10, 3.MD.3                           | 1 to 3                    | `count-it-and-chart-it`, "most" and "fewest" only                   | Thin                             |
| Averages and spread, 6.SP.5                               | 6                         | None                                                                | Missing                          |
| Logic                                                     | All                       | Sudoku to 6 × 6, mazes, sliding puzzles, memory                     | Partial. No clue-based deduction |

## 4. Errors and risks in current content

1. **Kite price changes.** `src/core/curriculum/catalog/strings.ts:764` says a kite costs five dollars. Line 767 then says "Show four dollars saved and how many you still need." The answer needs a price of six, which the prompt never states. A child who uses the five dollar price answers one and is wrong. Say the new price in the prompt.
2. **Shapes have one look each.** `E/shape-sorter/level.ts:30-43` fixes every form on purpose. The triangle always sits on its base (`src/features/early-learning/shapes/shapes.ts:60`). The early math guide advises varied examples and non-examples, and teaching that turning a shape does not change it. OPENED.
3. **"Borrow" conflicts with "trade".** `E/big-sums/strings.ts:19-22` says "carry one" and "Borrow a ten". `E/tens-and-ones/strings.ts:14` says "Trade ten ones for one ten". The intervention guide prefers "regrouping" to "borrowing or carrying". OPENED. Use "trade" in both.
4. **Coordinates name squares.** `E/find-the-spot/level.ts:89` counts squares from 1. Standard coordinates name points from an origin at 0, as 5.G.1 says. Teach the difference, or a child learns a habit to undo later.
5. **Chart levels repeat.** `src/features/toy-desktop/lessons/count-it-and-chart-it/level.ts:80-100` makes L1 equal L2 and L3 equal L4, while its `activity.ts:16-17` offers four levels.
6. **The time lab runs behind.** For ages 9 to 12, `src/features/field-guide/labs/Time.tsx:46-55` stops at quarter hours. `tell-the-time` reaches five minutes for ages 6 to 8.
7. **Easy floors for ages 9 to 12.** `E/what-comes-next/level.ts:74` offers 2, 3, 4, 5, 6. `E/number-line/level.ts:31` places numbers from 0 to 10. A new child starts above both, but drops to them after hard rounds.
8. **Minor.** The seventh tier in `E/fractions-on-the-line/level.ts:27` declares one whole, but line 98 picks one or two. The 4 × 4 "heart" at `E/find-the-spot/level.ts:31` is a diamond-like blob.

## 5. Gaps worth filling, ranked

| #   | Band      | What the child does                                                                                               | Standard                | Cost | Extend                                                          |
| --- | --------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------- | ---- | --------------------------------------------------------------- |
| 1   | 6-8, 9-12 | Places numbers on lines to 1,000, then lines that cross zero as a thermometer                                     | 2.NBT.2, 6.NS.6         | S    | `E/number-line/level.ts`. Negative numbers need new voice clips |
| 2   | 3-5, 6-8  | Hears a short story, moves things into a part-part-whole picture, and finds the missing part, difference or start | 1.OA.1, 1.OA.4, 2.OA.1  | M    | `E/add-and-subtract/`                                           |
| 3   | 6-8, 9-12 | Trades ten blocks beside each written column. Blocks fade at higher levels. Ages 6-8 gain L4                      | 2.NBT.7, 2.NBT.9        | M    | `E/big-sums/`                                                   |
| 4   | 9-12      | Splits a rectangle to solve 7 × 14, then 23 × 14. Also finds a missing factor                                     | 3.MD.7, 3.OA.4, 4.NBT.5 | M    | `E/times-tables/`                                               |
| 5   | 3-5, 6-8  | Finds every triangle among turned, thin and "almost" shapes, then sorts by sides and corners                      | K.G.2, 1.G.1, 2.G.1     | M    | `E/shape-sorter/` and `shapes.ts`                               |
| 6   | 6-8, 9-12 | Lays units end to end, reads a ruler, and later covers and measures area                                          | 1.MD.2, 2.MD.1, 3.MD.7  | M    | New activity                                                    |
| 7   | 9-12      | Joins and separates eighths by moving along the line, then fractions with unlike denominators                     | 4.NF.3, 5.NF.1          | M    | `E/fractions-on-the-line/`                                      |
| 8   | 9-12      | Picks the larger decimal, including traps such as 0.4 and 0.35                                                    | 4.NF.7                  | S    | `E/decimals-on-the-line/`                                       |
| 9   | 6-8, 9-12 | Answers "how many more" and reads bars that count by 2, 5 or 10                                                   | 1.MD.4, 3.MD.3          | S    | `count-it-and-chart-it/level.ts`                                |
| 10  | 6-8, 9-12 | Continues number patterns, then finds the rule of an input and output machine                                     | 4.OA.5, 6.EE.9          | M    | `E/what-comes-next/`                                            |
| 11  | 9-12      | Names and places points on axes from 0, later in four quadrants                                                   | 5.G.1, 6.NS.8           | M    | `E/find-the-spot/`                                              |
| 12  | 9-12      | Scales a recipe in a ratio table, then finds percents on a double number line                                     | 6.RP.3                  | M    | New activity, linked from the recipe lesson                     |

Item 8 needs marks hidden until after the answer, or the line gives it away. `shape-builder` could also let the child turn pieces with a click button. That is a cheap spatial gain.

## 6. How to teach it better

**What the evidence supports**

- The intervention guide rates representations, number lines and word problem instruction as strong evidence. OPENED. Its studies cover grades K-6 students who struggle, usually with a teacher. Do not promise the same gains from an app.
- MOE says teachers typically use Concrete-Pictorial-Abstract. OPENED. The October 2025 syllabus text I opened does not use the word "concrete".
- A [2020 conceptual paper](https://link.springer.com/article/10.1007/s10648-020-09581-7) questions whether one concrete-to-abstract order suits every topic. Its topic is OPENED, its conclusion is SEARCH.
- The intervention guide reserves "concrete" for physical materials and notes that their pictures can appear on a screen. OPENED. So the app offers the pictorial step at best. Field Guide practice prompts should send the child to real objects.

**Ages 3 to 5**

- Keep things on screen before numerals, as now. The early math guide rates teaching number through a developmental progression as moderate evidence. Its other four recommendations have minimal evidence. OPENED.
- Vary dot layouts in `quick-look`. Learning Trajectories expects children to recognize many arrangements shown briefly. OPENED. The app's child-controlled leaf respects the no-timer rule, so keep it.
- Show examples beside near misses: "This has three sides, but it is open."

**Ages 6 to 8**

- Use one picture for each problem type: joining, part-part-whole and comparing. The intervention guide warns against linking key words to operations, because the trick often fails. OPENED.
- Show blocks and digits together, changing in the same click. Remove blocks as the child succeeds. Bring them back after a miss, as `add-and-subtract` already does.
- Mix sums that need a trade with sums that do not, so the child must decide.

**Ages 9 to 12**

- Lead with number lines for fractions and decimals. The fractions guide rates this moderate evidence. OPENED.
- Use the area rectangle for multiplication, then fraction multiplication. One picture carries both ideas.
- Mix problem types. A WWC-reviewed [grade 7 trial of 63 students](https://ies.ed.gov/ncee/wwc/Study/89950) found a positive effect for mixed practice. OPENED. I found no primary school trial, so treat this as promising.
- Ask for an estimate first, then compare it with the answer.

**Two cautions.** The intervention guide rates timed activities as strong evidence. Hard rule 4 rules them out. Use untimed recall and the existing `review: true` queue instead, and accept that this is not the tested method. Spatial training shows a modest average transfer to math, g = .279, with larger effects when physical resources are included, as reported in [a later study](https://pmc.ncbi.nlm.nih.gov/articles/PMC10299554). OPENED. Do not claim that puzzles improve math scores.

## 7. Advanced path

**The barrier.** `src/activityShell/ActivityRun.tsx:640` takes the level range from the child's band. A parent can show an activity from another band, but an activity that serves the child's own band still stops at that band's top. Changing the band also changes target size, look and reading demands.

**The fix, cost L.** Separate content level from band look. Let levels continue into the next band's range while targets, voice and layout stay with the child's band. Trigger it after clean rounds at the top level, or by a parent switch. Never show the child a label or level number.

England's 2013 text says fast graspers should get rich problems before new content. OPENED. So offer a harder kind of question first, such as "find another way", then the next level.

| Beyond the ceiling of | Next steps                                                                                         | Ready when the child can                                                 |
| --------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| 3-5                   | Sums within 10 with a missing part, teen numbers as ten and some more, growing patterns            | Count out 10 things, say how many without recounting, make five two ways |
| 6-8                   | Subtraction with a trade, hundreds, tables beyond 2, 5 and 10, fractions on a line past one        | Trade ten ones for a ten unprompted, explain 34 as 3 tens and 4 ones     |
| 9-12                  | Fraction multiplication, percent, ratio, negative coordinates, one-step equations, mean and median | Recall most tables, place fractions on a line, compare unlike fractions  |

These readiness signs are my judgment from the order of the standards. They are not validated tests.

**An advanced child who cannot read or has small hands needs:**

- Every number, symbol and story spoken, with replay. `big-sums` already composes spoken numbers to 999.
- Symbols taught by voice before use, such as "this sign means is the same as".
- Targets at their own band's size. Use fewer, larger marks or a zoomed line instead of denser grids.
- Click to pick up and place, number keys on screen, and no typing.
- Pictures that stay available at high levels. Early math skill does not mean symbols are easy.

## 8. Out of scope, and what I could not verify

**Leave out**

- Timed fact drills, scores and speed goals.
- Long division practice, formal proof, handwriting numerals and full test preparation.
- Handling real weights and liquids. Use a printed or spoken "try it at home" prompt.
- Full grade 7 content. Finish the grade 4 to 6 gaps first.

**Not verified**

- The CCSS licence terms. The page did not load.
- The final England curriculum. Only the draft exists.
- Ages for each Learning Trajectories level. The pages I opened did not show them.
- The full text of the spatial training meta-analysis and the 2020 concreteness paper.
- How any activity behaves on screen. All app findings come from reading code.
- Voice clip counts for new content. Each M item needs its own clip estimate.
