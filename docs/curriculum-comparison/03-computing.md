# Computer skills, digital citizenship, coding, data and AI literacy

Read from source on 31 December 2026. I did not run the app, tests, or a build.

## 1. Bottom line

- **Mouse, keyboard, and desktop skills are the app's strength.** They go further than any framework I read. The weak spots are a missing home-row bridge for ages 6 to 8 and no own-words writing at the end of the typing course.
- **Coding is wide but split oddly.** Ages 3 to 8 get events and no `if`. Ages 9 to 12 get `if` and no events. No band uses both, and there is no `else`, comparison, logic operator, "repeat until", or user input.
- **The 9 to 12 ceiling is uneven.** Child-made blocks reach the CSTA middle school topic of procedures. Selection sits below CSTA grade 3, because `if` never meets events or the child's own projects.
- **`teach-the-sorter` is the best AI lesson here.** It runs a real model, and it matches where CSTA 2026 and England's draft curriculum are heading. It needs more scenarios, not a replacement.
- **Best next work:** scrambled programs, generated 9 to 12 robot puzzles, and more sorter scenarios are cheap. Predict-before-run and rejoining events with `if` cost more and change the most.

## 2. Sources used

| Framework or study                                                     | Publisher, edition                                                                     | Status and URL                                                                                                                                                                        |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PK-12 CS Standards                                                     | CSTA, 2026 edition, July 2026. Replaces 2017. CC BY-NC-SA 4.0                          | OPENED [PDF](https://csteachers.org/wp-content/uploads/2026/07/2026-CSTA-PK%E2%80%9312-Computer-Science-Standards.pdf)                                                                |
| Computing programmes of study, KS1 and KS2                             | DfE, 2013. Still statutory                                                             | OPENED [GOV.UK](https://www.gov.uk/government/publications/national-curriculum-in-england-computing-programmes-of-study/national-curriculum-in-england-computing-programmes-of-study) |
| Draft computing programme of study                                     | DfE, November 2026. Consultation closes 7 February 2027, first teaching September 2028 | OPENED [consultation](https://consult.education.gov.uk/curriculum-strategy/education-for-all-a-national-curriculum/), zip on that page                                                |
| Teach Computing Curriculum, KS1 and KS2 unit lists                     | NCCE. Site terms say OGL v3. I saw no post-review replacement                          | OPENED [KS1](https://teachcomputing.org/curriculum/key-stage-1), [KS2](https://teachcomputing.org/curriculum/key-stage-2)                                                             |
| Standards for Students                                                 | ISTE, 2024 document, version 4.02. All rights reserved                                 | OPENED [ISTE](https://iste.org/standards/students)                                                                                                                                    |
| Digital Literacy & Well-Being Curriculum, formerly Digital Citizenship | Common Sense Education, current site, K-7 lesson titles only                           | OPENED [Common Sense](https://www.commonsense.org/education/digital-literacy)                                                                                                         |
| AI Literacy Framework, final                                           | OECD and European Commission, 2026. CC BY 4.0                                          | OPENED [PDF](https://ailiteracyframework.org/pdfs/framework_pdf/AILF_en.pdf)                                                                                                          |
| SP 800-63B, revision 4                                                 | NIST                                                                                   | OPENED [NIST](https://pages.nist.gov/800-63-4/sp800-63b.html)                                                                                                                         |
| ScratchJr curriculum trial, grade 2                                    | Yang et al., 2025                                                                      | OPENED [PDF](https://sites.bc.edu/devtech/wp-content/uploads/sites/181/2024/10/blockimpact_paper_2024.pdf)                                                                            |
| Parsons problems, grade 6 blocks                                       | Tabarsi et al., 2024                                                                   | OPENED [PDF](https://par.nsf.gov/servlets/purl/10644057)                                                                                                                              |
| Parsons literature review                                              | Ericson et al., 2022                                                                   | OPENED in part [PDF](https://acris.aalto.fi/ws/portalfiles/portal/131069230/Parsons_Problems_and_Beyond_-_Systematic_Literature_Review_and_Empirical_Study_Designs_.pdf)              |
| Touch typing, grades 4 to 6                                            | van Weerdenburg et al., 2019                                                           | OPENED, abstract only [Crossref](https://api.crossref.org/works/10.1111/jcal.12323)                                                                                                   |
| Two keyboarding methods, elementary                                    | Open Journal of Occupational Therapy, 2019                                             | OPENED, abstract only [page](https://scholarworks.wmich.edu/ojot/vol7/iss4/3/)                                                                                                        |
| Formal keyboarding and writing scores                                  | JRBE, Tennessee                                                                        | OPENED, abstract only [page](https://jrbe.nbea.org/index.php/jrbe/article/view/34)                                                                                                    |
| Unplugged versus programming, meta-analysis                            | Li et al., 2022                                                                        | OPENED, abstract only [page](https://pure.ecnu.edu.cn/en/publications/the-effectiveness-of-unplugged-activities-and-programming-exercis/)                                             |
| Unplugged meta-analysis                                                | 2023                                                                                   | SEARCH [Springer](https://link.springer.com/10.1186/s40594-023-00434-7)                                                                                                               |
| PRIMM classroom study                                                  | Sentance, Waite, Kallia, 2019                                                          | SEARCH [QMUL](https://qmro.qmul.ac.uk/xmlui/handle/123456789/57800)                                                                                                                   |

**Licence limits.** CC BY-NC-SA, OGL, and "all rights reserved" are not on the app's allowed licence list. Cite codes and write original content. Ship no text from CSTA, NCCE, ISTE, or Common Sense.

## 3. Coverage

CSTA codes start with the grade: EK, E1 to E5, then MS for middle school. In England, KS1 is ages 5 to 7 and KS2 is ages 7 to 11.

### What the robot puzzles teach, in order

There are 53 fixed puzzles, plus generated ones and free drawing.

1. **Sequence.** `robot-first-steps`, ages 3 to 8: 12 steps, 1 to 4 absolute arrows.
2. **Loops, pen, and color.** `robot-patterns`, ages 6 to 12: 10 steps, up to about 13 blocks.
3. **Turns and angles, then nested loops.** `robot-inventor`, ages 9 to 12: 18 steps.
4. **Procedures.** The same activity. Preset names, no inputs to the block.
5. **One variable.** The same activity: `size`, in five puzzles.

Two side branches never rejoin the main line:

- **Events.** `robot-events`, ages 3 to 8: 6 steps, two triggers.
- **Conditionals.** `robot-choices`, ages 9 to 12: 7 steps, with "rock ahead" and "red tile" only.

**Absent:** `else`, comparisons, and/or/not, repeat until, user input, random, block inputs, a second variable, and a prediction step. Decomposition is implied in puzzles such as `twoHouses`, but nothing teaches it by name.

### Standards

| Skill                                        | Expected                                           | App today                                                         | Verdict                         |
| -------------------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------- |
| Sequence and simple debugging                | EK-PRO-PD-04, EK-PRO-TR-07, E1-PRO-TR-07           | `robot-first-steps`, two fix puzzles                              | Covered                         |
| Sequence, events, and loops together         | E2-PRO-PD-04                                       | Loops and events in separate activities                           | Partial                         |
| Add selection to that mix                    | E3-PRO-PD-04, KS2                                  | `robot-choices`, 9 to 12 only                                     | Partial                         |
| Debug with several strategies                | E5-PRO-TR-08                                       | 8 fix puzzles, a one-step button, hints                           | Partial                         |
| Trace, store, and compare variables          | E4-PRO-VD-06, E5-PRO-VD-06                         | `size` is set and changed, never compared                         | Partial                         |
| Loops with a condition, simple Boolean logic | Draft KS2                                          | None                                                              | Missing                         |
| Predict what a program does                  | KS1 and KS2, 2013 and draft                        | Never asked                                                       | Missing                         |
| Procedures                                   | MS-PRO-PD-12                                       | `robot-inventor` child-made blocks                                | Covered, above band             |
| Remix or combine programs                    | E5-PRO-PD-04                                       | Free drawing only                                                 | Thin                            |
| Pointer and keyboard use                     | Draft KS1                                          | 25 `computer-skills` activities                                   | Covered                         |
| Touch typing                                 | No grade stated in CSTA or the draft               | `typing-course`, 25 lessons, 9 to 12 only                         | Covered 9 to 12, Missing 6 to 8 |
| Hardware, input, and output                  | E1-SYS-HW-11, E2-SYS-HW-11                         | `parts-of-a-computer` 1-6, `in-and-out` 1-5                       | Covered                         |
| Troubleshooting                              | E4-SYS-HW-12                                       | `fix-it` 1-8, six faults                                          | Covered                         |
| Networks and packets                         | E3-SYS-NT-14, MS-SYS-NT-34                         | Passages in `read-and-find-out`, 9 to 12                          | Thin                            |
| Private information and passwords            | EK-SYS-SE-12, E1-SYS-SE-12                         | `secrets-stay-secret`                                             | Covered                         |
| Clues that sharing reveals                   | E3-SYS-SE-13                                       | Single fact cards, never combined facts                           | Partial                         |
| Scams and unsafe contact                     | Common Sense grade 4 topic                         | `pop-ups-and-tricks`, `messages-and-strangers`                    | Covered                         |
| Benefits, harms, and healthy use             | E2-SYS-IM-13, ISTE 1.2.c                           | None found                                                        | Missing                         |
| Persuasive design and autoplay               | Common Sense grades 1 and 5 topics                 | Ads labelled in `the-toy-web` only                                | Missing                         |
| Ownership and credit                         | Draft KS1, ISTE 1.2                                | `mine-yours-ask-first`, 12 cards. Asking, not crediting           | Partial                         |
| Is this content true?                        | Draft KS1 and KS2                                  | `is-it-real`, 9 cards                                             | Partial                         |
| Collect and chart data                       | E3-DAT-DC-09, E4-DAT-DC-09, draft KS2 spreadsheets | `count-it-and-chart-it`: 4 rows, values 1 to 9                    | Thin for 9 to 12                |
| Training data changes a model                | E2-ALG-ML-02, E3-ALG-ML-02, draft KS1              | `teach-the-sorter`, 4 scenarios                                   | Covered 6 to 8, Thin 9 to 12    |
| AI is not a person and can be wrong          | Draft KS1 and KS2, AILit "Engage with AI" 2 and 3  | `person-or-computer`, 24 lines                                    | Covered                         |
| Recommendations use data about you           | Draft KS2, AILit "Engage with AI" 4                | None found                                                        | Missing                         |
| Create digital media                         | KS1, KS2, ISTE 1.6                                 | Paint studio: pictures, books to 12 pages, animation to 24 frames | Covered                         |

## 4. Errors and risks in current content

1. **Wrong instruction, confirmed.** `src/features/robot-painter/strings.ts:91` says one block is not right and to change it. `screen/RobotPainter.tsx:71` speaks that for every fix puzzle. In `puzzles/tier-1/fixSwappedArrows.ts`, two neighboring arrows are swapped, so two places are wrong. The fix is a move or two changes. `puzzles/puzzles.test.ts:135` treats this puzzle as an exception, so the gap is known in code but not in speech.
2. **Advertised levels that do not differ.** `robot-new-pictures/activity.ts:17` gives ages 3 to 5 and ages 6 to 8 levels 1 to 10. `engine/randomPuzzle.ts:68` has only three for the youngest: 2, 3, or 4 arrows. The repeat puzzles for ages 6 to 8 also have three. A child can rise several levels with no longer plan to make.
3. **The 9 to 12 coding lab is below the 9 to 12 robot.** `src/core/curriculum/garden.ts:32` gives an arrows-only maze. The same child already uses loops and procedures.
4. **`is-it-real` clues never disagree.** In `toy-desktop/lessons/is-it-real/strings.ts:29` onward, all three clues point one way, and the grown-up is always right. A child can win by opening only the grown-up clue. Real checking means weighing sources that conflict.
5. **Password wording.** `secrets-stay-secret/strings.ts:29` praises "Long and mixed." NIST puts length first and bars forced character mixes. The scoring in `level.ts:18` handles this well. "Strong. Long is strong." would match it.
6. **Stale docs.** `robot-painter/README.md:3` says 30 puzzles, and line 90 says "exactly one wrong block". `typing-course/lessons.ts:4` says twenty lessons. There are 53 and 25.

## 5. Gaps worth filling, ranked

| #   | Gap                           | Band | What the child does                                                                                                   | Serves                                | Cost | Extend                                                |
| --- | ----------------------------- | ---- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ---- | ----------------------------------------------------- |
| 1   | Predict, then run             | All  | Before Go, taps where the robot will stop, or picks one of two drawings. A wrong guess just runs and shows the path   | KS1 and KS2 prediction, E4-PRO-VD-06  | M    | `screen/RobotPainter.tsx`, `engine/puzzle.ts`         |
| 2   | Scrambled programs            | All  | All the right blocks are there in the wrong order. Put them in order. No extra blocks at first                        | E1-PRO-TR-07, E3-PRO-TR-08            | S    | New `kind` beside `fix`, new puzzle files             |
| 3   | Endless 9 to 12 pictures      | 9-12 | Fresh puzzles with turns, nested loops, then `size`                                                                   | E4-PRO-VD-06                          | S    | `engine/randomPuzzle.ts`, `robot-new-pictures`        |
| 4   | Rejoin the branches           | 6-12 | Events for 9 to 12, first `if` for 6 to 8, both in free drawing                                                       | E2-PRO-PD-04, E3-PRO-PD-04            | M    | `robot-events`, `robot-choices`, `engine/freeMode.ts` |
| 5   | Otherwise and repeat until    | 9-12 | Turn if a rock is ahead, otherwise go forward. Repeat until the flower                                                | KS2, draft KS2                        | M    | `engine/program.ts`, `robot-choices`                  |
| 6   | Home-row bridge               | 6-8  | Rests fingers on F and J, then types short words with a finger picture                                                | Draft KS1 input devices               | M    | New activity using `typing-course` finger data        |
| 7   | Sorter: what is missing?      | 9-12 | Compares two training sets on the same new pictures, then says who or what was left out                               | E4-ALG-ML-02, E5-ALG-ML-02, draft KS2 | S    | `teach-the-sorter/level.ts`                           |
| 8   | Healthy use and design tricks | 6-12 | Works a toy video app. Finds what makes stopping hard, then switches autoplay off                                     | E2-SYS-IM-13, ISTE 1.2.c              | M    | One new `toy-desktop` lesson                          |
| 9   | A real data question          | 9-12 | Picks a question, spots a missing or impossible value, uses Total, chooses a chart, picks the claim the data supports | E3-DAT-DC-09, draft KS2               | M    | `count-it-and-chart-it`                               |
| 10  | Conflicting clues             | 9-12 | Weighs a trusted sender against a missing second source                                                               | Draft KS2                             | S    | `is-it-real/level.ts`                                 |
| 11  | Own-words writing             | 9-12 | Types two or three sentences about a picture. Nothing is scored                                                       | KS2 digital content                   | S    | End of `typing-course`, using notepad                 |
| 12  | Why am I seeing this?         | 9-12 | Taps toy videos, watches suggestions narrow, then widens them                                                         | AILit "Engage with AI" 4, draft KS2   | M    | `the-toy-web`                                         |
| 13  | How a message travels         | 9-12 | Splits a picture into packets, sends them by different routes, rebuilds it                                            | MS-SYS-NT-34                          | M    | One new `toy-desktop` lesson                          |

**Do first:** 2, 3, 7, and 10. They are mostly new data on working engines. Then do 1 and 4.

Item 4 needs a step for each band. Do not simply widen the `bands` list, because ages 6 to 8 need simpler `if` boards than today's.

## 6. How to teach it better

**What the evidence supports, and how far**

- **Block coding.** In a trial of 11 schools and 21 grade 2 classrooms, 24 ScratchJr lessons improved coding (d = 0.68). They did not improve general computational thinking.
- **Unplugged.** One meta-analysis of 29 articles found that unplugged work and programming both help. Unplugged looked stronger in primary school, but the difference was not significant. Use it as a partner to the screen.
- **Parsons problems.** In 199 sixth graders using blocks, scrambled programs gave higher grades in less time. The same paper cites work with ages 10 to 15 in which extra wrong blocks raised load and lowered completion. The 2022 review calls evidence on extra blocks unsettled. I found no direct evidence under age 10.
- **PRIMM.** The main study covers ages 11 to 14. Using "predict first" with younger children is a sensible extension, not a proven one. England's curriculum asks for prediction from KS1 regardless.
- **Typing.** A course in grades 4 to 6 improved typing, spelling, and story writing, with 154 children against 53 and no random assignment reported in the abstract. A Tennessee comparison found no significant writing gain. In the two-method study, a structured program beat free web practice on technique in kindergarten to grade 2, but not in grades 3 to 5. No study I found fixes a best starting age.

**Ages 3 to 5**

- Keep direct arrows first. Add one spoken prediction: "Where will the robot stop?" The child taps a square.
- Use two or three scrambled picture steps. Offer no extra blocks.
- Put the grown-up "be the robot" idea before the first plan puzzle, not only in the parent corner.
- Do not teach finger placement. Finding keys is enough.

**Ages 6 to 8**

- Teach loops by showing the long version first, then folding it into a repeat. Ask which part repeats.
- Give each trigger its own visible result. At present the firing order is mostly fixed, so events feel like one split sequence.
- Start the home row with few keys and no speed. Ask for looking at the screen, not the hands, only after the keys are familiar.
- In AI lessons, ask for a guess before "Let it try".

**Ages 9 to 12**

- Follow one pattern per idea: predict, run, explain one block, change it, then make your own.
- Name decomposition aloud: "What parts does this picture have? Make one block for each."
- Teach debugging as a routine: say what should happen, step to the first wrong move, change one thing, and run again.
- End each branch with an open project.

## 7. Advanced path

A parent can already open another band's activity, but it runs at the nearest band's level. The child has no route upward. These next steps need one: a plain "Try a new kind of puzzle" tile, always optional, with no lock or badge.

| Working band | Ready when the child                                                    | Next steps, in order                                                                                                                                                                                                         |
| ------------ | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3 to 5       | Plans 4 arrows without help and fixes both fix puzzles                  | 1. Five or six arrows. 2. Repeat with a picture count of 2 to 4 dots. 3. `robot-patterns` up to `repeatStairs`, fully spoken. 4. `teach-the-sorter` with two pictures per box                                                |
| 6 to 8       | Builds generated repeats cleanly and explains what repeats              | 1. `if` with one rock board. 2. Turtle square with 90 degree turns only. 3. First named block. 4. `size` with one change per loop                                                                                            |
| 9 to 12      | Finishes `robot-inventor` and `robot-choices` and predicts nested loops | 1. Otherwise, repeat until, and "and". 2. Compare a variable: if size is more than 5. 3. Blocks with one input, such as house of size 3. 4. Two robots or a key-controlled robot. 5. A read-only text view beside the blocks |

Steps 2 and 3 for ages 9 to 12 are real extension. CSTA's MS-PRO-PD-12 does not expect procedures with inputs even in middle school. A text view helps the move toward text code in KS3, where the draft allows blocks or text.

**Beyond coding, ages 9 to 12:** binary pixel pictures using the paint engine, packets, and testing a sorter on pictures held back from training.

**Advanced, not reading yet:** speak every block on focus, show counts as dots, and use pictures for conditions. Do not raise text along with logic.

**Advanced with small hands:** keep click to place, large blocks, and on-screen triggers beside any key press. Let an index-finger typist continue. Touch-typing form should not gate coding or writing.

**Readiness should be quiet.** Use clean rounds without hints at the top level, across two days. Tell the parent in plain words. Show the child only the new tile.

## 8. Out of scope, and what I could not verify

**Leave out**

- Live AI chat, real search, and real messaging. They need a network.
- Cameras, microphones, and sensors. Draft KS1 mentions photos and video, but the hard rules exclude them.
- Shared online projects, a full office suite, or a text programming language. The gain is small next to section 5.
- Typing speed goals, scores, and races.
- Careers, computing history, and environmental impact as new activities. A Field Guide lesson each is enough.

**Not verified**

- England's draft can change before summer 2027. Do not build to its exact wording.
- I read the CSTA standards for EK to MS, with full boundary notes for only some of them.
- For Common Sense I read lesson titles, not lessons. For AILit I read "Engage with AI" and part of "Shape AI".
- PRIMM and the 2023 unplugged meta-analysis come from search results. Their publisher pages blocked me or returned no article text.
- I did not open the original study behind the extra-blocks finding.
- I inferred lesson difficulty from source, not from watching children. I checked the paint studio's range, not every tool.
