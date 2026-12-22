# Field guide design

A child opens the field guide from Home, picks a topic and learns with a guide. Each short lesson has a demonstration, a check with spoken choices and a task to try away from the screen. A grown-up can confirm that last step. There are no scores or deadlines.

## One source for every device

`src/core/curriculum` owns the validated catalog, age bands, project IDs, and progress rules. Desktop, iPad, and iPhone run the same renderer, so they share the lesson player, voice clips, and illustrations. The desktop keeps Electron's isolation and network rules, and the [iPhone and iPad app](ios.md) runs the renderer in a SwiftUI web view. There are no purchases, web navigation, or remote content.

## Privacy and persistence

Progress belongs to the local player, and no account is needed. Completed lessons and adult confirmations are kept apart and merge by stable IDs. Artwork is preserved, and data for another family or player is rejected.

The copy game uses no camera. It shows a movement, invites the child to copy it, and lets them match it by hand.

## What is in it

Open **Field guide** at the top left of the home map. In the guide, the people button opens the parent gate before it shows the player's age band, completed lessons, and tasks awaiting confirmation. The default gate asks for three digits written as words. It deters pre-readers, but older children can read it. A grown-up can set a PIN in the parent corner instead.

| Section           | Try it                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------ |
| Anatomy           | Hear with your ears, then explore the skeleton, muscles and organs in older bands.                           |
| Careers           | Follow the path from animal helper to vet to large animal vet, or join a bakery team.                        |
| Drawing           | Find an outline and explore shade. Each of the 18 topics has its own coloring page.                          |
| Coding            | Tap or drag arrows into a program. Run it, edit a step and take the bee around rocks.                        |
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

## Catalog and local sync

The catalog uses the repository's band, profile and spoken string types. The catalog schema validates IDs, bands, pictures, checks and answers. The voice registry resolves each spoken handle to a bundled clip. Keep catalog IDs and the region order in `outlines.ts` stable. The shared player in `src/features/field-guide` consumes those assets. The iOS build and test instructions are in [ios.md](ios.md).

To color a shape, tap it or use Tab and Enter. Drag for a freehand stroke. The brush button also lets you click once to begin a line, move the mouse and click again to finish. Undo steps back through the current visit, then removes saved lines in reverse order. Use the zoom buttons or pinch with two fingers.

The session saves a versioned `field-guide` activity document for each child through the existing bridge. The 18 vector pages store fill colors and brush lines, with up to 256 strokes and 4,800 sampled positions per page to stay inside the document budget. These drawings travel in the guide snapshot. The separate desktop paint studio's PNG gallery stays local.

The parent action **Test local sync** creates a temporary replica for that guide visit. The same exchange runs on reconnect until the guide closes. The profile and journal persist independently on the device. The replica never contacts another device. The tests exercise two independent clients with a common adapter.

- `SyncBackend.exchange` merges one family and player atomically. A reply must validate and match both IDs. Re-read the current state after waiting for a reply to preserve intervening work.
- Completed lessons and confirmations merge by set union. A confirmation must refer to a completed lesson. This includes milestones and capstones.
- The profile and each page resolve independently by latest revision, with a deterministic tie break on the validated fields. Concurrent edits to the same page keep one version. Local revisions advance even if the clock moves backward during an edit.

## Validation

Use `npm run check`, `npm run typecheck`, `npm run lint`, `npm run knip`, `npm run format:check`, `npm test` and `npm run test:tz`. Run `npm run e2e -- e2e/shell/fieldGuide.spec.ts` for desktop sign-off and restart. `npm run e2e:browser` checks saved coloring pages in the touch build in Chromium, and CI repeats that in WebKit. A simulator or device check is separate.
