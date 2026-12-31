# Build plan

Written 2026-12-31, after Nicolas answered the five questions in the [main report](../curriculum-comparison.md). Where this page differs from the main report or [appendix 6](06-advanced.md), this page wins.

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

- A teen sees every activity that serves ages 9 to 12, at the 9 to 12 levels, plus everything made for teens. `nearestServedBand` already gives this. No existing activity lists the new band just to appear.
- A teen's look uses the 9 to 12 tokens. No text or picture speaks to a small child.
- Every activity gets two bands with different types. `LookBand` is always the profile's band. It sets targets, text, speech, hint timing, and scale. `ContentBand` picks the levels and content.

### Growing

- `src/core/activityKit/reach.ts` holds `levelWindow`, `contentBandAt`, and `isSecureAt`, as appendix 6 describes with its section 15 corrections.
- Reach is `age`, `grow`, or `ahead` for each subject. The default is `grow`, for new and existing children.
- The level scale goes up to 20. An activity may add a `past` limit above its oldest band's `max`. A child reaches it by growing. It never changes where a new child starts.
- Games whose content differs by band declare `scales: 'per-band'` and do not grow in place. So do pointer games whose targets shrink below the child's own size.
- `follows` lists what a game depends on. Offers go one band up at most. A game without `follows` is never offered.

### Age restriction

- An activity or a Field Guide lesson may set `restrictedTo: Band`. It exists only for children in that band or older.
- Growth, "something new", "Start ahead", and opening a single game never pass it. Only changing the child's age band does.
- One function decides it, and every reader goes through that function. A registry test proves that no restricted item is reachable from a younger band by any route, including its direct address.
- Restricted now: lessons on how bodies change while growing up, for ages 9 to 12 and up. They are plain, factual, and have no anatomical drawings. They are off until a parent turns them on.

### Hiding modules

- A parent can hide, for each child, a whole place on the map, an early learning group, a Field Guide topic, or one game.
- Saved as `hiddenModules` in the child's settings, beside the existing lists. Hidden always wins over grown, found, and shown.
- A hidden place leaves the map. The rule that keeps one game open in every area applies only to areas that are not hidden. At least one place must stay.
- Nothing tells the child that something is hidden.

### Memory

- A missed question retires after clean answers on two different local days, neither the day it was missed.
- A finished Field Guide lesson can return as one warm-up question a week or more later, from age 6.
- Nothing shows a due list or a count.

### Life prep

- A sixth map place, `life-prep`, appears for ages 13 to 17 only. Its area has a youngest band, so the "one game in every area" rule never opens it for a younger child.
- Every amount, tax rate, form, and price is from a pretend town, and the app says so. The app has no network and no updates, so real figures would go stale. Each activity ends by saying which kind of official source to check for real numbers.
- No path after school is ranked above another. College, trades, apprenticeships, military service, work, and time to decide all get equal space.
- The app gives no advice about a child's own money, and never asks for real income, a real name on a form, or a real address.

## Saved data

| Document            | Change                                                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `profile`           | Accepts `band-13-17`                                                                                                |
| `settings` 4 to 5   | `reach` for each subject, `hiddenModules`, `foundActivities`, `openedRestricted`, `firstShelf`                      |
| `progress` 2 to 3   | The look band on each round, `lastStepSolved`, `grownFrom`, and missed questions with their miss day and clean days |
| Field Guide journal | Lessons that were hard, and the last day each was reviewed. New fields have defaults.                               |

One migration for each document. Backups and every saved release in `src/core/storage/fixtures/` must open with nothing lost.

## Work packages

Each package owns its files. Shared files belong to the package named first. Every package adds its own unit tests, end-to-end spec, together line, finish line, and Spanish where its area already has Spanish.

### Stage 1. Foundation

| Package               | Owns                                                                                                                       | Delivers                                                                                                                                                          |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1 Core               | `src/core/bands.ts`, `activityKit`, `storage`, `src/activityShell`, `src/registry`, look-band checks across `src/features` | Bands, growing, restriction, module hiding rules, memory, saved data, the empty `life-prep` area and map place                                                    |
| F2 Field Guide engine | `src/core/curriculum`, `src/features/field-guide`                                                                          | One catalog file for each topic, lesson steps that grow with age, the answer lights up after the second miss, topic growth, warm-up questions, restricted lessons |

### Stage 2. Content and screens

| Package                      | Delivers                                                                                                                                                                                    |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1 Math                      | Every row in [appendix 1, section 5](01-math.md), and its fixes                                                                                                                             |
| C2 Reading                   | Every row in [appendix 2, section 5](02-literacy.md), starting with the shared phonics table, and its fixes                                                                                 |
| C3 Coding                    | Robot rows in [appendix 3, section 5](03-computing.md): predict, scrambled programs, endless puzzles, events with `if`, otherwise, repeat until                                             |
| C4 Computer and digital life | The other rows in appendix 3: sorter, conflicting clues, data question, healthy use, suggestions, how a message travels, home-row bridge, own-words writing                                 |
| C5 Field Guide content       | Every fix and lesson in appendices [4](04-science-health.md) and [5](05-social-arts.md), restricted lessons, and teen lessons in money, careers, home economics, practical life, and health |
| C6 Life prep                 | The new area. See below.                                                                                                                                                                    |
| C7 Early years and nature    | Story and pictures, position words, counting to 20, life cycles, meadow weather, food chain, fair test, and why animals live where they do                                                  |
| C8 Parents and shell         | Reach choices, module hiding, "something new", the "try together" line on the finish screen, first shelf, session length question at setup, plain overview sentences                        |
| C9 Projects and arts         | Six real projects, looking at your own picture, paint mixing, sound contrasts, a scene as a book page                                                                                       |
| C10 Deeper play              | Find every way, find the slip, make one for someone                                                                                                                                         |

### Life prep activities

| Activity              | The teen                                                                               |
| --------------------- | -------------------------------------------------------------------------------------- |
| Read a paycheck       | Finds hours, pay, tax, and take-home pay on a pretend pay stub, then spots a mistake   |
| A month of money      | Plans needs, wants, and savings, then handles a surprise bill                          |
| What borrowing costs  | Compares paying a card in full, paying the minimum, and a loan                         |
| A pretend tax form    | Copies wages and tax paid from a pretend slip and works out a refund or an amount owed |
| Paths after school    | Compares paths by time, cost, pay, and daily work, and keeps a private shortlist       |
| Compare two offers    | Weighs pay, benefits, travel, and hours                                                |
| Rent a place          | Checks a pretend lease, adds the move-in costs, and finds the risky line               |
| Run a home for a week | Plans meals, laundry, cleaning, and a repair within a budget, using unit prices        |
| What insurance does   | Matches risks to cover, and works out a deductible                                     |
| Apply for a first job | Builds a pretend one-page résumé and answers two interview questions                   |

### Stage 3. Finish

1. Merge the packages and settle conflicts.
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
