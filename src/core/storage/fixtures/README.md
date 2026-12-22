# Saved data from each release

One folder per released version, laid out as the desktop app's `data/` folder. `src/platform/savedData.test.ts` opens each with the current code and fails on any loss. The release tag check fails until the version being released has its folder.

To add one, save two children's worth of data with that version's schemas: every document, every activity state, a gallery picture, and a trashed one. Never edit a released folder.
