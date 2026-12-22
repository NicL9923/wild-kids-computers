# Field guide design

A child opens the field guide from Home, picks a topic and learns with a guide. Each short lesson has a demonstration, a check with three spoken choices and a task to try away from the screen. The choices come in a shuffled order, and one short "because" line follows the answer, right or wrong. A grown-up can confirm the last step. There are no scores or deadlines.

## One source for both apps

The TypeScript package in `src/core/curriculum` owns the validated catalog, age bands, project IDs and progress rules. Both clients use the same React lesson player, local voice registry and illustrations. Start with Anatomy. No open pull request or remote anatomy branch was visible at 50d45d1. Follow with everyday skills, creative tools, then projects that combine them.

The desktop entry keeps Electron's existing isolation and network rules. The iOS sibling bundles a dedicated touch entry inside a SwiftUI WebKit host. This keeps the pointer, sound and lesson code shared and avoids a second mobile dependency tree. Its navigation, safe areas, layout and targets are designed for touch. No purchases, web navigation or remote content.

## Privacy and saved data

Use the current local profile as the unit of ownership. Keep completion sets and adult confirmations separate. Everything stays on the device. No account is required, and there is no sync.

Use a camera-free copy game in this version. Show a movement, invite the child to copy, and let them match it by hand. Leave camera input behind an interface. This preserves the permission deny list and keeps frames out of storage.

## What ships in this branch

Open **Field guide** at the lower left of the meadow. It uses the same exit, replay and mute controls as the activities. Topics and lessons are picture tiles that fill the screen and turn pages when they do not fit. On the topic shelf, the grown-ups button opens a gate before showing the active player's age band, completed lessons and tasks awaiting confirmation. The default gate asks for three digits written as words. It deters pre-readers, but older children can read it. Desktop families can configure a PIN in the parent corner.

| Section           | Try it                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------ |
| Anatomy           | Hear with your ears, then explore the skeleton, muscles and organs in older bands.                           |
| Careers           | Follow the path from animal helper to vet to large animal vet, or join a bakery team.                        |
| Drawing           | Find an outline and explore shade. Each of the 18 topics has its own coloring page.                          |
| Coding            | Choose or drag arrows into a program. Run it, edit a step and take the bee around rocks in new gardens.      |
| Geography         | Read maps, keys and scale, then explore continents, oceans, landforms, climate and borders.                  |
| Space             | Explore day and night, the Moon, our solar system, gravity, galaxies and space exploration.                  |
| Government        | Learn shared rules, voting, town services, elections, branches of government and compromise.                 |
| Money             | Count, set money aside and choose what fits a budget.                                                        |
| Music             | Edit a sequence of sounds, silences or notes, then hear it back.                                             |
| Time              | Move both hands of an analog clock in linked steps, including half and quarter hours.                        |
| Health            | Practice hygiene, nutrition, sleep routines and getting help with a scrape.                                  |
| Practical life    | Clean a spill, learn kitchen safety and scale a recipe.                                                      |
| Home economics    | Match pairs, sew a running stitch, measure a repair and price supplies.                                      |
| Working together  | Take turns, follow directions and ask for details.                                                           |
| Copy a move       | Copy claps and gestures. Choose the matching movement without using a camera.                                |
| Milestones        | Three projects for ages 3 to 5, five for 6 to 8 and six for 9 to 12.                                         |
| Capstone projects | Each band has a small business, a family event, a harvest meal, a lasting build and a creative project.      |
| Life skills       | Explore feelings, safety around water, fire and strangers, manners, pet care, emergency calls and gratitude. |

The labs are open practice. Only a lesson check records completion. A project check means the child understood a step. A grown-up separately confirms the off-screen work. Tasks like family trees are done on paper. The app never asks for photos, contacts, addresses or recordings.

## Shared package

Desktop, iPad and iPhone build from the same renderer. The catalog schema validates topic IDs, bands, pictures, three choices, the answer and the because line. The topic IDs are a fixed tuple in `topicIds.ts`, so a misspelled lab or outline key does not compile. Keep catalog IDs and the region order in `outlines.ts` stable. A word budget per band runs with the string checks. Garden generation and solving are in `garden.ts`, and a test solves every band's gardens over many seeds.

## Coloring

The whole page and every color stay on one screen. Choose a shape to fill it, or use Tab and Enter. Drag for a freehand line. The brush button begins a line with one press and finishes it with another. Undo steps back through the current visit, then removes saved lines in reverse order. Zoom with the buttons or two fingers.

A changed page also goes to the child's gallery as a picture, saved after a pause and before the page closes. Each visit makes one new picture. If the save fails, the child stays on the page and hears why, as in the paint studio.

## Saved work

The session saves a versioned `field-guide` activity document for each child through the existing bridge. It holds fill colors and brush lines for the 18 pages, with up to 256 strokes and 4,800 sampled positions per page, plus finished lessons, their dates and grown-up confirmations. Documents from earlier releases still open. `finishedLessons` in `journal.ts` returns each finished lesson's topic, title and last date for the parent corner.

## Validation

Use `npm run check`, `npm run typecheck`, `npm run lint`, `npm run knip`, `npm run format:check`, `npm test` and `npm run test:tz`. Run `npm run e2e -- e2e/shell/fieldGuide.spec.ts` for desktop sign-off and restart. The `npm run e2e:browser` command builds both entries and exercises offline coloring with touch input in Chromium. Native verification is separate.
