# Saved data from each release

One folder per released version, laid out as the desktop app's `data/` folder. `src/platform/savedData.test.ts` opens each with the current code and fails on any loss. The release tag check fails until the version being released has its folder.

To add one, raise the version, put what the version adds in `tools/tasks/writeSavedData.task.ts`, and run that task. It saves the last release's folder again with today's code. Each folder holds two children's worth of data: every document, every activity state, and pictures and other works that are saved, trashed, and deleted. Never edit a released folder.
