# Field guide design

A child opens the field guide from Home, picks a topic and learns with a guide. Most lessons are a few short steps: say, show, predict, choose, sort, order, place, match, then a task to try away from the screen. Older short lessons have a demonstration, a check, and a task. Choices come in a shuffled order. A first miss replays the demonstration as a clue, and a second miss adds the short "because" line; a right answer plays a chime, says yes, shows the picture and reads the "because" line. A grown-up can confirm the last step. There are no scores or deadlines.

At most one warm-up question from an earlier lesson waits on the shelf, and the child can skip it. When a child finishes a topic's lessons, some topics offer the next band's lessons one at a time. Safety, health, money, and social topics never do that.

## What a grown-up controls

A grown-up can hide a topic or the whole guide. A lesson with `restrictedTo` never opens below that band. A lesson with `parentOpens` also needs a switch in the parent corner, which shows every word the child will hear. These lessons use both: private parts and doctor visits from age 3, body changes, the reproductive system and how a pregnancy begins from age 9, and detailed anatomy, pregnancy and birth from age 13. Changing a child's age, or restoring a backup, turns off any made for another age. Ordinary body safety lessons are open at every age. A test fails if an open lesson names genitals or explains reproduction. `src/core/curriculum/access.ts` is the only gate.

## One source for every device

`src/core/curriculum` owns the validated catalog, age bands, project IDs, and progress rules. Desktop, iPad, and iPhone run the same renderer, so they share the lesson player, voice clips, and illustrations. The desktop keeps Electron's isolation and network rules, and the [iPhone and iPad app](ios.md) runs the renderer in a SwiftUI web view. There are no purchases, web navigation, or remote content.

## Privacy and saved data

Progress belongs to the local player, and no account is needed. Completed lessons and adult confirmations are kept apart. Everything stays on the device, and there is no sync.

The copy game uses no camera. It shows a movement, invites the child to copy it, and lets them match it by hand.

## What is in it

Open **Field guide** at the top left of the meadow. It uses the same exit, replay and mute controls as the activities. Topics and lessons are picture tiles that fill the screen and turn pages when they do not fit. On the topic shelf, the grown-ups button opens a gate before showing the active player's age band, completed lessons and tasks awaiting confirmation. The default gate asks for three digits written as words. It deters pre-readers, but older children can read it. Families can configure a PIN in the parent corner.

| Section           | Try it                                                                                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Anatomy           | Hear with your ears, then explore the skeleton, muscles and organs in older bands. Reproductive system lessons, once a grown-up opens them.                               |
| Careers           | Follow the path from animal helper to vet to large animal vet, or join a bakery team.                                                                                     |
| Drawing           | Explore round, thick, thin, near, far, overlapping and shaded art. Each of the 18 topics has its own coloring page. Drawing tasks offer Paint it beside paper.            |
| Coding            | Choose or drag arrows into a program. Run it, edit a step and take the bee around rocks in new gardens.                                                                   |
| Geography         | Read maps, keys and scale, then explore continents, oceans, landforms, climate and borders.                                                                               |
| Space             | Explore day and night, the Moon, our solar system, gravity, galaxies and space exploration.                                                                               |
| Government        | Learn shared rules, voting, town services, elections, branches of government and compromise.                                                                              |
| Money             | Count, set money aside, spot ads and choose what fits a budget. Teens learn about credit, bank accounts and scams.                                                        |
| Music             | Edit a sequence of sounds, silences or notes, then hear it back, or try Copy my tune.                                                                                     |
| Time              | Turn both hands of an analog clock directly or in linked steps, including half and quarter hours.                                                                         |
| Health            | Practice hygiene, nutrition, sleep routines and getting help with a scrape. Body change lessons, once a grown-up opens them.                                              |
| Practical life    | Clean a spill, learn kitchen safety and scale a recipe.                                                                                                                   |
| Home economics    | Match pairs, sew a running stitch, measure a repair and price supplies.                                                                                                   |
| Working together  | Take turns, follow directions and ask for details.                                                                                                                        |
| Copy a move       | Copy claps and gestures. Choose the matching movement without using a camera.                                                                                             |
| Milestones        | Three projects for ages 3 to 5, five for 6 to 8 and six for 9 to 12.                                                                                                      |
| Capstone projects | Two projects for each band up to 12, each in three sittings with saved work to improve, and tasks to try at home.                                                         |
| Life skills       | Explore feelings, safety around water, fire and strangers, manners, pet care, emergency calls and gratitude. Private parts and doctor visits, once a grown-up opens them. |

The labs are open practice. Only a lesson check records completion. A project check means the child understood a step. A grown-up separately confirms the off-screen work. Tasks like family trees are done on paper. The app never asks for photos, contacts, addresses or recordings.

## Shared package

Desktop, iPad and iPhone build from the same renderer. The catalog schema validates topic IDs, bands, pictures, checks (three choices or a do-it step), and the because line. The topic IDs are a fixed tuple in `topicIds.ts`, so a misspelled lab or outline key does not compile. Keep catalog IDs and the region order in `outlines.ts` stable. A word budget per band runs with the string checks. Garden generation and solving are in `garden.ts`, and a test solves every band's gardens over many seeds. Interactive lessons and labs reuse `useGuideCarryKit` (`src/features/field-guide/useGuideCarryKit.ts`) to feed `useCarry` scope, sound, speech, and checkpoint holds.

## Coloring

The whole page and every color stay on one screen. Choose a shape to fill it, or use Tab and Enter. Drag for a freehand line. The brush button begins a line with one press and finishes it with another. Undo steps back through the current visit, then removes saved lines in reverse order. Zoom with the buttons or two fingers.

A changed page also goes to the child's gallery as a picture, saved after a pause and before the page closes. Each visit makes one new picture. If the save fails, the child stays on the page and hears why, as in the paint studio.

## Saved work

The session saves a versioned `field-guide` activity document for each child through the existing bridge. It holds fill colors and brush lines for the 18 pages, with up to 256 strokes and 4,800 sampled positions per page, plus finished lessons, their dates and grown-up confirmations. Documents from earlier releases still open. `finishedLessons` in `journal.ts` returns each finished lesson's topic, title and last date for the parent corner.

## Validation

Use `npm run check`, `npm run typecheck`, `npm run lint`, `npm run knip`, `npm run format:check`, `npm test` and `npm run test:tz`. Run `npm run e2e -- e2e/shell/fieldGuide.spec.ts` for desktop sign-off and restart. `npm run e2e:browser` checks saved coloring pages in the touch build in Chromium, and CI repeats that in WebKit. A simulator or device check is separate.
