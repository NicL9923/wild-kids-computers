# 06. Gifted and advanced children across the whole app

Code read at `b3bdbd2e`, 2026-12-31, with nothing changed. **Proposed** marks design choices, not findings.

**Read [section 15](#15-corrections-after-review) with this design.** An independent review found gaps in sections 7 and 12, and section 15 replaces the affected parts.

## 1. Bottom line

1. **The biggest wall is inside games the child already has.** In 78 cases, a game's next band holds higher levels that the child's own band cannot reach. A parent cannot fix that today, because the switch only opens games from other bands.
2. **The levels are already mostly continuous.** I ran every level generator with 40 seeds at each shared level. Of 81 steps from one band to the next, 66 give identical levels, 2 join end to end, and 13 differ. For 68 steps, difficulty can simply continue.
3. **Recommendation: keep the age band for look, target size and speech, and let content grow per subject.** Games grow in place when the child is ready. A quiet tile offers a few new games. A parent can hold a subject at age level or start it ahead.
4. **The 11-year-old needs new content, not a setting.** All 49 round-based games for 9-12 can be topped out in about two sessions of clean play each, and no higher band exists.
5. **Never tell the child they are advanced.** No label, level, badge or "harder" button. One rule for every child, so nobody has to be nominated.

## 2. Sources

OPENED: I read the page or PDF. SEARCH: only search results support it. MEMORY: not checked.

| Source                                                                                                                                                                                                                 | Edition or date                                                                                          | What it supports                                                                                                                                           | Status                    |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| [NAGC Pre-K-Grade 12 Gifted Programming Standards](https://assets.noviams.com/novi-file-uploads/nagc/pdfs-and-documents/nagc_2019_prek-grade_12_gift.pdf)                                                              | 2019. The [NAGC standards page](https://nagc.org/standards) still links it, and I found no newer edition | 2.2.4 above-grade-level assessment, 2.3.1 universal screening, 3.1.4 depth, 3.1.6 "compact, deepen, and accelerate", 4.1.4 feedback on effort and mistakes | OPENED (cited standards)  |
| [Steenbergen-Hu, Makel, Olszewski-Kubilius](https://static1.squarespace.com/static/53ecd9dde4b0d7bcbf3158b7/t/59230999d482e90fb1a0cf67/1495468442931/Full+Study+-+100+Years+of+Research+Grouping+and+Acceleration.pdf) | 2016                                                                                                     | Accelerated students vs same-age peers g = 0.70, vs older peers g = 0.09 (not significant)                                                                 | OPENED (abstract, limits) |
| [Umbrella review, Frontiers in Education](https://www.frontiersin.org/journals/education/articles/10.3389/feduc.2026.1925181/full)                                                                                     | 2026                                                                                                     | 17 meta-analyses. Acceleration positive for learning, neutral to slightly positive socially. Quality varies, and it does not rank the approaches           | OPENED (abstract, limits) |
| [A Nation Empowered](https://www.accelerationinstitute.org/nation_empowered/)                                                                                                                                          | 2015 (date from MEMORY)                                                                                  | Landing page only, not the volumes                                                                                                                         | OPENED (page)             |
| [Acceleration Institute, subject acceleration](https://www.accelerationinstitute.org/Acceleration_Explained/SubjectAcceleration.aspx)                                                                                  | Undated                                                                                                  | Decide by subject, not composite score. Check for gaps before moving on                                                                                    | OPENED                    |
| [Bernstein, Lubinski, Benbow](https://pmc.ncbi.nlm.nih.gov/articles/PMC9355332)                                                                                                                                        | 2020/2021                                                                                                | Amount of acceleration unrelated to well-being at age 50 in selected samples                                                                               | OPENED (abstract)         |
| [Warne, above-level testing](https://www.gwern.net/doc/iq/high/smpy/2012-warne.pdf)                                                                                                                                    | 2012                                                                                                     | A test at the child's own level hits a ceiling. Evidence for the other claimed benefits varies                                                             | OPENED (abstract, part)   |
| [Renzulli and Reis, compacting](https://gifted.uconn.edu/schoolwide-enrichment-model/curriculum_compacting)                                                                                                            | Undated                                                                                                  | 40 to 50% of material removed for selected students with no loss on most post-tests                                                                        | OPENED (part)             |
| [Renzulli's enrichment model](https://gifted.uconn.edu/schoolwide-enrichment-model/semexec/)                                                                                                                           | Undated                                                                                                  | Type I exposure, Type II thinking skills, Type III self-chosen investigation                                                                               | OPENED (part)             |
| [Enrichment meta-analysis, PLOS ONE](https://pmc.ncbi.nlm.nih.gov/articles/PMC12510610/)                                                                                                                               | 2025                                                                                                     | g = 1.14 for cognitive skills, from only 16 publications                                                                                                   | OPENED (abstract)         |
| [USC prompts of Depth and Complexity](https://sites.usc.edu/gifteded/prompts-of-depth-and-complexity)                                                                                                                  | Undated                                                                                                  | Lists prompts such as patterns, rules, proof and unanswered questions                                                                                      | OPENED                    |
| [Slavin, Mastery Learning Reconsidered](https://www.gwern.net/doc/psychology/1987-slavin.pdf)                                                                                                                          | 1987                                                                                                     | "Essentially no evidence" on standardized measures for group-based mastery                                                                                 | OPENED (abstract)         |
| [Kulik, Kulik, Bangert-Drowns](https://www.academia.edu/81783373/Effectiveness_of_Mastery_Learning_Programs_A_Meta_Analysis)                                                                                           | 1990                                                                                                     | Mean effect 0.52 across 108 evaluations                                                                                                                    | SEARCH                    |
| [Kelly et al., EDM poster](https://www.educationaldatamining.org/EDM2015/proceedings/poster630-631.pdf)                                                                                                                | 2015                                                                                                     | Three correct in a row is adequate for the next problem. Five predicts transfer better                                                                     | OPENED                    |
| [NAGC asynchronous development tip sheet](https://devonshire.ccsd59.org/wp-content/uploads/sites/7/2017/08/NAGC-Asynchronous-Development-Tip-Sheet.pdf)                                                                | School-hosted copy                                                                                       | A 6-year-old may think like a 9-year-old with age-typical motor skill. Reading and math may differ                                                         | OPENED                    |
| [NAGC twice-exceptional position paper](https://assets.noviams.com/novi-file-uploads/nagc/Position_Statements/NAGC_PositionPaper_2E.pdf)                                                                               | Current link                                                                                             | Strength-based, talent-focused support                                                                                                                     | OPENED (part)             |
| [Card and Giuliano, PNAS](https://pmc.ncbi.nlm.nih.gov/articles/PMC5137751)                                                                                                                                            | 2016                                                                                                     | Referral by parents and teachers under-refers poor, Black and Hispanic children, English learners and girls                                                | OPENED (abstract)         |
| [Grissom and Redding, via NEPC](https://nepc.colorado.edu/node/7783)                                                                                                                                                   | 2016                                                                                                     | Black students with high scores are less often assigned to gifted services                                                                                 | OPENED (abstract)         |
| [Li and Bates preprint](https://mrbartonmaths.com/resourcesnew/8.%20Research/Mindset/Mindset%20replication.pdf)                                                                                                        | Preprint, published 2019 (date from SEARCH)                                                              | Three failures to replicate harm from intelligence praise, n = 624                                                                                         | OPENED (abstract)         |
| [Brummelman et al.](https://research-portal.uu.nl/ws/files/5605755/728.full.pdf)                                                                                                                                       | 2014                                                                                                     | Inflated praise lowers challenge seeking in children with low self-esteem                                                                                  | OPENED (abstract)         |
| [Hoge and Renzulli](https://nrcgt.uconn.edu/research-based_resources/hogerenz/)                                                                                                                                        | 1991                                                                                                     | Direct evidence on the gifted label is lacking                                                                                                             | OPENED (summary)          |

**How far the evidence goes.** Acceleration has the best support, but it was studied in schools, not apps, and accelerated children are usually selected. Enrichment effects rest on few studies. Mastery learning looks weaker on standardized tests. Harm from intelligence praise is contested, and evidence on the label is thin. So "no labels" rests on hard rule 4 and caution, not a proven effect.

**Licence limits.** The NAGC standards are copyrighted, so cite codes only. Avoid the Depth and Complexity name and icons. The general ideas are enough.

## 3. How other products let a child move up

| Product           | Mechanism                                                                                                                                                                                                                                                                     | Status                             |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Khan Academy Kids | A parent changes the learning level from a menu. The path then adapts by topic, and library sections have their own level menu ([help](https://khankids.zendesk.com/hc/en-us/articles/360041615571-How-does-the-learning-level-adjust-and-how-do-I-view-my-child-s-progress)) | SEARCH, help site blocked my fetch |
| Khan Academy      | Course challenges let a learner who knows the material move faster ([help](https://support.khanacademy.org/hc/en-us/articles/5548760867853))                                                                                                                                  | SEARCH, same reason                |
| Beast Academy     | An adaptive placement test, or a parent picks. The level can move forward or back at any time ([help](https://help.beastacademy.com/a/1792597-how-to-change-your-student-s-beast-academy-online-level))                                                                       | OPENED                             |
| Prodigy           | A parent's grade override. The child first works through shaky prerequisites ([blog](https://prodigygame.com/main-en/blog/prodigy-grade-override-tool)). Paid members only                                                                                                    | OPENED                             |
| AoPS Alcumus      | Prefers harder problems as the topic rating rises. A difficulty setting shifts the odds ([blog](https://artofproblemsolving.com/blog/articles/alcumus-a-peek-under-the-hood-of-our-adaptive-learning-tool))                                                                   | OPENED                             |

Borrow levels per subject, an adult override, prerequisites first, and movement both ways. Leave out ratings, visible levels, paid gates and arrival tests.

## 4. How the app works today

One `band` on the profile drives everything:

| What it sets                            | Where                                              |
| --------------------------------------- | -------------------------------------------------- |
| Look, target size (72, 56, 44 px), text | `src/styles/tokens.css:127`                        |
| Which games appear                      | `src/core/activityKit/visibility.ts:28`            |
| Level floor and ceiling                 | `src/core/activityKit/difficulty.ts:52` and `:108` |
| Field Guide lessons, exact match only   | `src/features/field-guide/FieldGuide.tsx:203`      |

`ActivityRoute.tsx:34` already computes a separate `contentBand`, but only for a game that does not serve the child's own band.

**Clean rounds needed to reach the top level**, at two clean rounds per level. Two-answer rounds take longer.

| Band | Round-based games | Median | Most | Can be topped within two sessions |
| ---- | ----------------- | ------ | ---- | --------------------------------- |
| 3-5  | 46                | 6      | 18   | 41                                |
| 6-8  | 84                | 10     | 18   | 38                                |
| 9-12 | 49                | 4      | 8    | 49                                |

At the top, the level stops moving and nothing tells the parent.

### The three children

**A 5-year-old who reads and adds** sees 50 of 107 activities.

- `add-and-subtract` stops at level 4: totals up to 6, with objects to count. Written number sentences start at level 6.
- `count-the-flowers` stops at 8 flowers. `build-the-word` stops at three-letter and simple four-letter words.
- No game asks this child to read a printed word or sentence. `sight-words`, `missing-letter` and `read-and-find-the-picture` start at 6-8. A parent can open those, and they keep 72 px targets.
- A parent cannot raise `add-and-subtract`, because it already serves 3-5.
- Raising the band lifts everything at once. Targets shrink to 56 px, the 8 games made only for 3-5 leave, and every 3-5 Field Guide lesson disappears.

**A 7-year-old ready for fractions** gets a real start, then stops.

- `fractions` ends at level 5: naming halves, thirds and fourths.
- `fractions-on-the-line` ends at level 3. Fractions past 1 and comparing are at levels 5 to 7.
- `times-tables` ends at the 2, 5 and 10 facts. `big-sums` ends before borrowing.
- `same-amount` and `decimals-on-the-line` are for 9-12 only. A parent can open them, but the levels that lead up to them stay locked.

**An 11-year-old who has finished everything** has nowhere to go.

- Highest content: facts to 10 x 10, three-digit sums, division with remainders to 9 x 9, equivalent fractions, hundredths, 40 reading passages, 25 typing lessons, 35 robot steps across three sets.
- The parent switch can open only younger games.
- Robot free draw, the toy desktop and the paint studio stay open-ended.
- `robot-new-pictures`, the one endless coding puzzle game, is not offered to 9-12 (`activity.ts:12`), although its generator accepts that band.

## 5. Coverage against the requirement

| Need                        | Source                        | Today                                                         | Verdict |
| --------------------------- | ----------------------------- | ------------------------------------------------------------- | ------- |
| Pace matched to the child   | NAGC 3.1.6                    | Adaptive, two rounds per level, capped by age                 | Partial |
| Above-level information     | NAGC 2.2.4, Warne             | Rounds stop at the age ceiling, so the app cannot see past it | Missing |
| Subject by subject          | Acceleration Institute        | One band for all subjects                                     | Missing |
| Prerequisites before a jump | Acceleration Institute        | Parent opening checks nothing                                 | Missing |
| Skip what is known          | Compacting, NAGC 3.1.6        | Youngest two bands start at the lowest level                  | Thin    |
| Depth and complexity        | NAGC 3.1.4                    | Free play, books, movies, capstones                           | Thin    |
| Same check for every child  | NAGC 2.3.1, Card and Giuliano | Depends on a parent finding the switches                      | Missing |
| Uneven development          | NAGC tip sheet                | Opened games keep big targets, raising the band does not      | Partial |
| Feedback on mistakes        | NAGC 4.1.4                    | Calm finish lines, explanation after misses                   | Covered |

## 6. Options

| Option                                   | Good                                   | Bad                                                  | Verdict                  |
| ---------------------------------------- | -------------------------------------- | ---------------------------------------------------- | ------------------------ |
| A. Raise the band                        | Exists                                 | Changes look, targets, reading and every subject     | Keep for birthdays       |
| B. Open single games                     | Exists, keeps targets                  | Cannot lift shared games, skips steps                | Keep as override         |
| C. Content level per subject             | Fits uneven children                   | A setting alone still needs a parent to notice       | Part of the answer       |
| D. Difficulty continues past the ceiling | Invisible, reversible, reuses 68 steps | Stops where the next band stops                      | Core of the answer       |
| E. "Show me something harder"            | Child has a say                        | "Harder" invites comparison, and refusing loses face | Reworded as a quiet tile |
| F. Extension content                     | Only fix for 9-12                      | Costs the most                                       | Final phase              |

**Recommended: D and C together, then E, then F.**

## 7. The design (Proposed)

### 7.1 Two bands, never confused

- **Look band:** always `profile.band`. Sets targets, text size, speech on hover and hint timing.
- **Content band:** chosen per round from the level being played.

Make them different types, so passing the wrong one does not compile. This matters now: `ToyDesktop.tsx:369` turns off spoken names when the content band is 9-12. A 7-year-old whose parent opens `find-it` therefore gets less speech.

### 7.2 Growing in place

```ts
// src/core/activityKit/reach.ts
type Reach = 'age' | 'grow' | 'ahead';
interface LevelWindow {
  min: number;
  max: number;
  start: number;
}
function levelWindow(definition, lookBand, reach, progress): LevelWindow;
function contentBandAt(definition, lookBand, level): ContentBand;
function isSecureAt(progress, level): boolean;
```

- `age`: today's behavior.
- `grow`: today's range until the child is secure at its top. Then the next band's maximum applies. Level 4 leads to level 5, with no jump.
- `ahead`: the window is open from the start, and a new game begins at the top of the child's own age range.
- `min` never changes, so the way down is always there.
- Growth goes one band up. Reaching 9-12 content at age 5 takes a parent.

The 13 steps whose levels differ must declare `scales: 'per-band'` and do not grow in place. They are `wake-charge-sleep`, `toy-computer-jobs`, `the-toy-web`, `secrets-stay-secret`, `person-or-computer`, `open-and-close`, `mine-yours-ask-first`, `count-it-and-chart-it`, `robot-new-pictures`, `sentence-builder`, `match-numeral-to-quantity`, `type-your-name` and `number-row`. A registry test repeats my comparison and fails on any undeclared difference.

### 7.3 The readiness signal

It uses rounds already saved. `recentRounds` keeps ten, each with mistakes, hints, time, level and number of choices.

**Secure at level L** means that of the last five rounds, all at L or above, at least four were clean, none was a struggle, and they span two calendar days, to rule out one lucky or helped session. For two-answer rounds, use seven of the last eight.

- In any one window, pure guessing passes about 4.5% of the time with three choices, 1.6% with four, and 3.5% with two.
- Five rounds follows Kelly et al. The exact numbers are mine and need testing with children.
- A wrong call is cheap. One round with three slips drops a level at once.

**Faster start, as light compacting.** While a child has never slipped in a game, one clean round raises the level, for rounds with three or more choices. That halves the climb. After the first slip it takes two again.

### 7.4 New games: the "something new" tile

A game may declare what comes before it:

```ts
follows: [
  { id: 'fractions-on-the-line', level: 5 },
  { id: 'tens-and-ones', level: 6 },
]; // decimals-on-the-line
```

When every prerequisite is secure and the parent has not hidden the game, one tile appears at the end of that group.

- It is silent on arrival. It speaks only when pointed at or chosen: "Here is something new. You can go back any time."
- No glow, count or badge, and at most one per group. Never on the finish screen, where it would prompt more play.
- Ignoring it brings no reminder. Once opened, the game stays, even if the child later struggles.

A game without `follows` is never offered. **The safe default is parent-only.** Leave it off `messages-and-strangers`, `pop-ups-and-tricks`, `person-or-computer`, `is-it-real`, `the-toy-web` and `mine-yours-ask-first`. Skill at sums does not make a child ready for content about strangers.

Starter chains, for the subject researchers to check:

| New game                           | Follows                                             |
| ---------------------------------- | --------------------------------------------------- |
| `sight-words`                      | `letter-sounds` 5, `build-the-word` 4               |
| `read-and-find-the-picture`        | `sight-words` 4                                     |
| `number-line`, `skip-counting`     | `count-the-flowers` 5                               |
| `tens-and-ones`                    | `make-ten` 5, `count-the-flowers` 7                 |
| `times-tables`, `share-it-out`     | `add-and-subtract` 6, `skip-counting` 3             |
| `fractions`                        | `share-it-out` 2                                    |
| `same-amount`                      | `fractions` 6, `fractions-on-the-line` 3            |
| `decimals-on-the-line`             | `fractions-on-the-line` 5, `tens-and-ones` 6        |
| `read-and-find-out`                | `read-and-find-the-picture` 4, `sentence-builder` 6 |
| `robot-patterns`, `robot-inventor` | last step of the set before                         |

### 7.5 Motor size and reading

- **Targets** stay at the look band. Six word choices at 72 px must fit at 1024 by 640. I found no end-to-end test of an opened game from another band, so add one first.
- **Inputs** are already declared. For 3-5, never offer a game that needs `text-entry`, `double-click`, `right-click`, `scroll` or `zoom`. A parent can still open it.
- **Reading** needs a new required field, `reading: 'none' | 'words' | 'sentences'`. `sight-words` counts as `none`, because it speaks the word and teaches the print. A 3-5 child is offered any other reading game only after `sight-words` is secure at level 4, or when the parent sets Letters to "Start ahead". The replay control still reads everything aloud.
- **Trap:** `LabFrame.tsx:30` writes its band to `data-band`, which sets target size. Pass the look band there before any lab grows.

### 7.6 Saved data and migration

| Document                 | Change                                                                                                                               | Migration                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| `settings` 4 to 5        | `reach`, one value for each of six subjects: letters, numbers, puzzles and shapes, our world (with the Field Guide), computer, robot | All set to the default Nicolas picks. Hidden and shown lists stay as they are |
| `progress` 2 to 3        | `found: activityId[]` for games the child opened from a tile                                                                         | Empty list                                                                    |
| `progress`, per activity | `grownFrom?: Band`, set once when a child is first secure at that band's top                                                         | Left out. Worked out from saved rounds at the next finished round             |

- `grownFrom` is needed because a child moved down a band also has a high saved level, which today is clamped. Keep that.
- When a parent raises the band, levels carry over on the shared scale.
- `hiddenActivities` still wins. Turning off a found game must add it to that list, because `visibility.ts:134` today does so only for games in the child's band.

### 7.7 Stepping back down

- **Automatic:** the current rule, across the old age ceiling too. No sound, message or change of screen.
- **Child:** pick any other game. Younger games never disappear.
- **Parent:** "Keep to their age" for a subject. The next round is back in range, and practice history stays.

### 7.8 What the parent sees

Under **Games for this child**, each subject gets three choices: **Keep to their age**, **Grow when ready**, or **Start ahead**.

The overview adds one plain sentence where it applies: "Add and take away now goes past ages 3 to 5." At the 9-12 top: "Often works alone on the hardest rounds here. Try making a puzzle together."

No level numbers, percentages or sibling comparisons. The words gifted and advanced appear nowhere.

### 7.9 Field Guide

When a child finishes every lesson in a topic for their band, that topic shows the next band's lessons after their own. This needs no new saved data, because `journal.completed` stores lesson ids that include the band.

- Allow: anatomy, careers, coding, drawing, geography, government, motion, music, space, time.
- Parent only: health, practical life, home economics, life skills, money, working together, milestones, capstones. These assume tools, money or independence a bright 5-year-old may not have.
- Keep `WORD_BUDGETS` tied to the lesson's band. The sentence limit rises from 12 to 15 words between 3-5 and 6-8, a small listening step.

## 8. Faster is not deeper

Growing in place is acceleration. It brings the next thing sooner, then runs out. Depth stays on one idea. **Proposed**, three round types:

1. **Find every way.** Make ten: find all the pairs. Works at every age.
2. **Find the slip.** A worked answer has one wrong step. The child finds it and hears why. Best from age 6.
3. **Make one for someone.** The child builds a maze, pattern or robot picture. The app checks that it can be solved, then someone else plays it. Best from age 6.

## 9. Gaps worth filling, ranked

| #   | What the child gets                                                   | Band      | Serves     | Cost | Extend                                              |
| --- | --------------------------------------------------------------------- | --------- | ---------- | ---- | --------------------------------------------------- |
| 1   | Shared games keep growing                                             | 3-5, 6-8  | NAGC 3.1.6 | M    | `difficulty.ts`, `ActivityRun.tsx`                  |
| 2   | Endless robot puzzles for older children                              | 9-12      | 3.1.4      | S    | `robot-new-pictures`, plus turns and nested repeats |
| 3   | Faster start after clean rounds                                       | All       | 3.1.6      | S    | `difficulty.ts`                                     |
| 4   | Something-new tile with prerequisites                                 | 3-5, 6-8  | 2.2.4      | M    | `visibility.ts`, `AreaScreen.tsx`                   |
| 5   | Missing-digit sums, missing-factor facts, splitting 14 x 6 into parts | 9-12      | 3.1.4      | M    | `big-sums`, `times-tables`                          |
| 6   | Add fractions with one denominator, compare decimals                  | 9-12      | 3.1.4      | M    | `same-amount`, `decimals-on-the-line`               |
| 7   | "Which sentence tells you?" and two linked stories                    | 9-12      | 3.1.4      | M    | `read-and-find-out`                                 |
| 8   | Next lessons in a finished topic                                      | 3-5, 6-8  | 5.1.2      | S    | `FieldGuide.tsx`                                    |
| 9   | Make one for someone                                                  | 6-8, 9-12 | Type III   | L    | `mazes`, `what-comes-next`, robot                   |

Levels stop at 10. `big-sums`, `share-it-out`, `same-amount`, `decimals-on-the-line` and `read-and-find-out` have four free levels each, `fractions` two, `times-tables` one. Most 9-12 puzzle games have none, so they need new round types. Add top levels as a separate `past` limit, because raising `max` also raises the 9-12 starting level.

## 10. Teaching advanced children, by age

- **3 to 5.** Thinking can run ahead of hands (NAGC tip sheet). Keep targets large and speech full. Grow quantity before notation, and offer print only after letter sounds are secure.
- **6 to 8.** Check prerequisites by subject (Acceleration Institute). Keep pictures while numbers get harder.
- **9 to 12.** Replace practice they no longer need (compacting) with the round types in section 8.
- **Twice-exceptional, all ages.** Strong reasoning can sit beside weak typing, reading or attention. Keep readiness per subject, so slow typing never blocks math. The access settings already apply at every level.

## 11. Check against the hard rules

| Rule                         | Result                                                     |
| ---------------------------- | ---------------------------------------------------------- |
| 1. No network                | Pass, all signals are local                                |
| 2. Original work             | Pass, no outside items or icons                            |
| 3. Asset licences            | New tile picture and voice clips need entries              |
| 4. No manipulative design    | Pass while the tile stays silent and off the finish screen |
| 5. Spoken, no reading at 3-5 | Needs decision 2                                           |
| 6. One goal                  | Pass, if each new round type keeps its game's goal         |
| 7. Click before drag         | Pass, with the input filter                                |
| 8. No Node access            | Pass, uses the current storage bridge                      |

## 12. Build plan

| Phase | Work and main files                                                                                                                           | Tests                                                                                                                                                                                 | Cost |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| 0     | `robot-new-pictures` for 9-12. Speech follows the look band in `ToyDesktop.tsx` and the lessons with a `talkative` flag                       | Generator solvable at each level. Opened `find-it` speaks names for 6-8                                                                                                               | S    |
| 1     | `reach.ts`, `difficulty.ts`, `defineActivity.ts` (`scales`), `schemas.ts`, `progress.ts`, `ActivityRun.tsx` picks the content band each round | Threshold table for `isSecureAt`, both migrations, scale test over the registry, one end-to-end run that grows past the ceiling and steps back, layout check at 72 px and 1024 by 640 | M    |
| 2     | Parent rows and sentences: `GamesVisibilitySection.tsx`, `overview.ts`, `strings.ts`, Spanish                                                 | Each choice changes the next round. Sibling unaffected                                                                                                                                | M    |
| 3     | `follows`, `reading`, `visibility.ts`, `AreaScreen.tsx`                                                                                       | Prerequisites exist, have no cycles and are reachable. Hidden wins. No tile without `follows`. Found game survives a struggle                                                         | M    |
| 4     | `FieldGuide.tsx`, `LabFrame.tsx`                                                                                                              | Topic grows only when finished. Parent-only topics never do                                                                                                                           | S    |
| 5     | Extension levels and round types from section 9                                                                                               | Existing level tests, question variety, screenshots                                                                                                                                   | L    |

In phase 1, take the content band out of the React key in `ActivityRoute.tsx`, or crossing a ceiling will restart the visit.

Phase 1 helps the younger two with no new content. Phase 5 helps the 11-year-old.

## 13. Decisions only Nicolas can make

1. **Default for existing and new children.** I recommend "Grow when ready". A parent-only default repeats the nomination problem Card and Giuliano found.
2. **Reading at 3 to 5.** May a child who has shown they read be offered a reading game, with replay reading it aloud? I recommend yes, never required.
3. **May a child open a new game without a grown-up?** I recommend yes, for games with `follows`.
4. **Parent-only list.** Confirm the six safety games and eight Field Guide topics.
5. **Top of the app.** I recommend depth within ages 3 to 12, not middle school topics.
6. **Wording.** Approve the tile line and the three parent choices.

## 14. Out of scope and not verified

- **Out of scope:** IQ or placement tests, contests, algebra, and any claim to identify gifted children.
- **Not verified:** both Khan Academy help sites, the _A Nation Empowered_ volumes, and the published version of Li and Bates.
- **Not tested:** no child has tried these thresholds. I did not run the app or view opened games at 72 px. The level comparison covers generated levels, not screens. Climb figures come from code, not play.

## 15. Corrections after review

An independent reviewer read this design against the code on 2026-12-31. The parent session confirmed the code behind items 1 to 4. The rules below are proposals that replace what sections 7 and 12 say.

1. **Sequences need their own readiness signal.** `isSecureAt` reads `recentRounds`, and sequence activities never write it. `furthestStep` records the step reached, so solving the second-to-last step already saves the last one (`ActivityRun.tsx:772`). Save a "last step solved" flag. `robot-patterns` and `robot-inventor` follow that flag.
2. **`sight-words` counts as `reading: 'words'`.** The child hears a word and picks from silent printed words, so it does require reading. Offer it to ages 3 to 5 only if Nicolas approves decision 2.
3. **Motor size also lives inside level generators.** `follow-the-trail` narrows to 65 units, and `catch-the-fireflies` and `pack-the-picnic` also shrink their targets. These three do not grow in place until their sizes take the look band. Check every other pointer game for the same thing.
4. **Sort every direct band check.** About 66 places in `src/features` and `src/activityShell` compare `band` to a value. Hint timing, spoken names, desktop scale, and robot timing should follow the look band. Six toy desktop lessons define their own `talkative` flag besides `ToyDesktop.tsx`.
5. **Cap `follows` at one band up,** as growth in place already is. Without the cap, a chain through `fractions` could offer a 5-year-old a game for ages 9 to 12.
6. **Keep found games in `settings`,** beside the hidden and shown lists, so one document decides what a child sees. "Keep to their age" hides found games and remembers them. Hidden always wins.
7. **Save the look band with each round.** Count a round toward readiness only when it was played in the child's current look band. Otherwise a child moved down a band would grow back up at once from old rounds. `grownFrom` applies only when it equals the current look band.
8. **Cover backups and old saves.** Update `src/core/storage/backup.ts` and test against every release in `src/core/storage/fixtures/`.
9. **Name the missing subjects.** The toy desktop belongs with computer skills. "Start ahead" does nothing extra for the 13 games whose content differs by band.
10. **Field Guide labs stay at the look band** in the first version, even when their topic grows.
11. **Check touch screens too:** a phone in landscape and a split iPad, at the child's own target size.

Items 3 and 4 make phase 1 larger than the M in section 12. Plan for M to L.
