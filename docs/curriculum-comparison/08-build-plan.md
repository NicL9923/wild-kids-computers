# Build plan

Written 2026-12-31, after Nicolas answered the five questions in the [main report](../curriculum-comparison.md). GPT-6.3 Astra and Gemini 4 Neon, both at High, reviewed the first draft. Both said to go ahead with changes, and this version includes them. Where this page differs from the main report or [appendix 6](06-advanced.md), this page wins.

## What Nicolas decided

1. **"Grow when ready" is on for every child.** Age-restricted content, such as some anatomy, stays restricted by age no matter how far a child has grown.
2. **A 3 to 5 child who has shown they can read may be offered reading games.** They stay optional, with replay.
3. **A child may open a "something new" game without a grown-up.** Safety games stay with the parent.
4. **The app does not stop at 12.** For now, content for high-school ages is mainly life prep: money, taxes, running a household, and college, trades, careers, and other paths.
5. **Build all of it.** Every phase in the main report is in scope, in one pull request.
6. **Parents can opt out of or hide whole modules.**

## The rules everything follows

### Bands

A fourth band, `band-13-17`, joins `BANDS`. Names in code never change for the first three.

- `servesBand` in `bands.ts` lets a teen inherit everything that serves ages 9 to 12, at the 9 to 12 levels. Visibility, parent switches, coloring pages, Spanish detection, and the Field Guide all use it. No existing activity lists the new band just to appear.
- `visualBand` maps a teen to the 9 to 12 look, so `data-band` never holds a value the stylesheets do not know. The profile's own band is on `data-age-band`. No text or picture speaks to a small child.
- Code asks `isBandAtLeast(band, 'band-9-12')` in place of comparing with `'band-9-12'`. New children aged 13 to 17 start in the middle of a range, like ages 9 to 12.
- Every activity gets two bands with different types, through generators, shell, and components. `LookBand` is always the profile's band. It sets targets, text, speech, hint timing, and scale. `ContentBand` picks the levels and content.

### Growing

- `src/core/activityKit/reach.ts` holds `levelWindow`, `contentBandAt`, and `isSecureAt`, as appendix 6 describes with its section 15 corrections.
- Reach is `age`, `grow`, or `ahead` for each subject. The default is `grow`, for new and existing children.
- The level scale goes up to 20. An activity may add a `past` limit above its oldest band's `max`. A child reaches it by growing. It never changes where a new child starts.
- Games whose content differs by band declare `scales: 'per-band'` and do not grow in place.
- `follow-the-trail`, `catch-the-fireflies`, and `pack-the-picnic` take the look band into their size math, so targets never shrink below the child's own size and the games can grow.
- Growing past a ceiling never restarts the visit.
- Rounds saved before this version have no look band. They keep their history and never count toward readiness. A finished sequence is recorded only when its last step is solved, and never guessed from `furthestStep`.
- `follows` lists what a game depends on. Offers go one band up at most. A game without `follows` is never offered.

### Age restriction

- An activity or a Field Guide lesson may set `restrictedTo: Band`. It exists only for children in that band or older.
- Growth, "something new", "Start ahead", and opening a single game never pass it. Only changing the child's age band does.
- One function decides it, and it runs before every other rule: shown, found, opened, restored, and grown. Every reader uses it on read, including parent switches, warm-ups, played lately, finished lessons, and restored backups. So moving a child down a band locks the item at once.
- A registry test proves that no restricted item is reachable from a younger band by any route, including its direct address.
- Restricted now: lessons on how bodies change while growing up, for ages 9 to 12 and up. They are plain, factual, and have no anatomical drawings. They are off until a parent turns them on, for each child, after reading the full text in the parent corner. Turning one off works at once. Ordinary body safety, and telling a trusted adult, never sit behind this switch.
- An unavailable lesson never counts toward finishing a topic.

### Hiding modules

- A parent can hide, for each child, a whole place on the map, an early learning group, a Field Guide topic, or one game.
- Saved as `hiddenModules` in the child's settings, beside the existing lists. Hidden always wins over grown, found, shown, and restored.
- A hidden place leaves the map, and its address goes back to the map.
- The rule that keeps one game open in every area applies only to areas that are open to the child's age and not hidden. It never reopens something a parent hid or an age rule locks. The parent corner refuses a change that would leave an open place empty, and says to hide the place.
- At least one place that suits the child's age must stay. If saved data ever leaves none, the map shows a short line asking for a grown-up, and changes nothing.
- Nothing tells the child that something is hidden.

### Memory

- A missed question retires after clean answers on two different local days, neither the day it was missed. A clock that moves backward never retires a question.
- A finished Field Guide lesson can return as one warm-up question a week or more later, from age 6.
- Nothing shows a due list or a count.

### Life prep

- A sixth map place, `life-prep`, appears for ages 13 to 17 only. Its area has a youngest band, so the "one game in every area" rule never opens it for a younger child.
- Every amount, tax rate, form, and price is from a pretend town, and the app says so. The app has no network and no updates, so real figures would go stale. Each activity ends by saying which kind of official source to check for real numbers.
- No path after school is ranked above another. College, trades, apprenticeships, military service, work, and time to decide all get equal space.
- The app gives no advice about a child's own money, and never asks for real income, a real name, or a real address. Forms and the job application belong to a pretend person and use choices, not free text.
- Saved choices say "saved on this device". They never say private. A clear button removes them.
- Borrowing sums state their assumptions and have exact unit tests. The lessons separate tax taken from pay and tax owed, and say that leases, insurance, and laws differ by place.
- Military service gets the same plain facts as other paths, including commitment and risk.
- An independent reviewer checks the facts before any clip is made.

## Saved data

| Document            | Change                                                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `profile`           | Accepts `band-13-17`                                                                                                |
| `settings` 4 to 5   | `reach` for each subject, `hiddenModules`, `foundActivities`, `openedRestricted`, `firstShelf`                      |
| `progress` 2 to 3   | The look band on each round, `lastStepSolved`, `grownFrom`, and missed questions with their miss day and clean days |
| Field Guide journal | Lessons that were hard, and the last day each was reviewed. A new version, with a migration.                        |

- One migration for each document. Backups and every saved release in `src/core/storage/fixtures/` must open with nothing lost.
- Old missed questions keep their place with an unknown miss day.
- The old migrations keep their own maximum of 10 when the scale grows to 20.
- `firstShelf` is off for children who already exist, so an upgrade hides nothing.
- No lesson ID or activity ID is ever renamed or removed.

## Work packages

Each package owns its files. A new activity sets `finishLine` and `togetherLine` in its own `activity.ts`, so packages do not share those string files. The parent session alone regenerates `englishHashes.json` and voice clips, and merges each stage before the next one starts.

Only the shell, the parent corner, computer skills, and the toy desktop have Spanish today. Packages that touch those add Spanish. The rest stay in English.

Every package adds unit tests, an end-to-end spec for each new activity, and checks at the child's own target size, including a phone.

### Stage 1. Foundation

| Package               | Owns                                                                                    | Delivers                                                                                                                                                                  |
| --------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1 Core               | `activityKit`, `storage`, `src/activityShell`, `src/registry`, band checks across `src` | Growing, restriction, hiding rules, memory, saved data, "something new", the `life-prep` area that stays off the map until it has a game                                  |
| F2 Field Guide engine | `src/core/curriculum`, `src/features/field-guide`                                       | One catalog file for each topic, lesson steps that grow with age, the answer lights up after the second miss, topic growth, warm-up questions, the restricted lesson gate |

### Stage 2A. Content

| Package                      | Delivers                                                                                                                                               | Order numbers |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------- |
| C1 Math                      | [Appendix 1, section 5](01-math.md) and its fixes, except charts                                                                                       | 1000 to 1099  |
| C2 Reading                   | [Appendix 2, section 5](02-literacy.md), phonics table first, and its fixes. Sole owner of `read-and-find-out`.                                        | 1100 to 1199  |
| C3 Coding                    | Robot rows of [appendix 3, section 5](03-computing.md)                                                                                                 | 1200 to 1299  |
| C4 Computer and digital life | The other rows of appendix 3. Sole owner of `count-it-and-chart-it`, including the math and weather chart rows.                                        | 1300 to 1399  |
| C5 Field Guide content       | Fixes and lessons in appendices [4](04-science-health.md) and [5](05-social-arts.md), restricted lessons, teen lessons in five topics                  |               |
| C6 Life prep                 | The new area, below                                                                                                                                    | 1500 to 1599  |
| C7 Early years and nature    | Story and pictures, position words, counting to 20, life cycles, food chain, fair test, animal homes                                                   | 1600 to 1699  |
| C8 Parents and shell         | Reach choices, module hiding, restricted lesson preview, first shelf, session length at setup, "try together" on the finish screen, overview sentences |               |

### Stage 2B. Built on 2A

| Package              | Delivers                                                                                              |
| -------------------- | ----------------------------------------------------------------------------------------------------- |
| C9 Projects and arts | Six real projects, looking at your own picture, paint mixing, sound contrasts, a scene as a book page |
| C10 Deeper play      | Find every way, find the slip, make one for someone                                                   |

### Life prep activities

| Activity              | The teen                                                                                     |
| --------------------- | -------------------------------------------------------------------------------------------- |
| Read a paycheck       | Finds hours, pay, tax, and take-home pay on a pretend pay stub, then spots a mistake         |
| A month of money      | Plans needs, wants, and savings, then handles a surprise bill                                |
| What borrowing costs  | Compares paying a card in full, paying the minimum, and a loan                               |
| A pretend tax form    | Copies wages and tax paid from a pretend slip and works out a refund or an amount owed       |
| Paths after school    | Compares paths by time, cost, pay, and daily work, and keeps a shortlist                     |
| Compare two offers    | Weighs pay, benefits, travel, and hours                                                      |
| Rent a place          | Checks a pretend lease, adds the move-in costs, and finds the risky line                     |
| Run a home for a week | Plans meals, laundry, cleaning, and a repair within a budget, using unit prices              |
| What insurance does   | Matches risks to cover, works out a deductible, and finds what a policy leaves out           |
| Apply for a first job | Helps a pretend person choose what goes on a one-page résumé and which interview answers fit |

### Stage 3. Finish

1. Settle the merged branch, and update the spec, architecture, and research notes.
2. Generate and check the missing voice clips, English and Spanish.
3. Run the build, static checks, unit tests, and the end-to-end specs for changed activities. Check opened games at the child's own target size on a phone, a split iPad, and at 1024 by 640.
4. Look at screenshots for every new screen.
5. Independent review of the whole diff, then fix what it finds.
6. Record short demo videos and open one pull request.

## Not in this pull request

- Academic high-school courses. Life prep comes first.
- Real tax law, real rates, or any country's forms.
- Everything under "Leave these out" in the main report, except where this page changes it.
- A version number change or a release.
