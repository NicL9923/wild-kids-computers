import { describe, expect, it } from 'vitest';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { createToyClipboard } from '../../../../app/inputGuards.ts';
import { emptyTune, tuneFrom, type Tune } from '../../model/apps/tune.ts';
import { reduce } from '../../model/desktop.ts';
import { nodeAtPath } from '../../model/fileSystem.ts';
import { playSteps } from '../harness/playSteps.ts';
import activity from './activity.ts';
import { generateLevel, JOB_ORDER, withGalleryPictureCopy, type ToyComputerJobsLevel } from './level.ts';
import { jobSteps } from './steps.ts';

function hasAddedNote(current: Tune, base: Tune): boolean {
  return current.steps.some((step, si) => step.some((on, ni) => on && base.steps[si]?.[ni] !== true));
}

function needId(level: ToyComputerJobsLevel, path: string): string {
  const node = nodeAtPath(level.desktop.fs, path);
  if (node === undefined) throw new Error(`missing ${path} in ${level.job}`);
  return node.id;
}

function trashId(level: ToyComputerJobsLevel, name: string): string {
  const node = Object.values(level.desktop.fs.nodes).find((n) => n.name === name);
  if (node === undefined) throw new Error(`missing trashed ${name}`);
  return node.id;
}

function levelForJob(
  job: (typeof JOB_ORDER)[number],
  band: 'band-6-8' | 'band-9-12' = 'band-9-12',
): ToyComputerJobsLevel {
  for (let seed = 1; seed <= 500; seed += 1) {
    const made = generateLevel(seed, 6, band);
    if (made.job === job) return made;
  }
  throw new Error(`could not generate job ${job} for ${band}`);
}

describe('toy-computer-jobs level', () => {
  it('stays deterministic for every band and difficulty', () => {
    if (activity.kind !== 'rounds') throw new Error('expected rounds activity');
    for (const band of activity.bands) {
      const range = activity.difficulty[band];
      if (range === undefined) continue;
      for (const difficulty of [range.min, range.max]) {
        expect(generateLevel(99, difficulty, band)).toEqual(generateLevel(99, difficulty, band));
      }
    }
  });

  it('reaches all 12 jobs across seeds at band-9-12', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 200; seed += 1) {
      seen.add(generateLevel(seed, 6, 'band-9-12').job);
    }
    expect(seen).toEqual(new Set(JOB_ORDER));
  });

  it('copies a gallery picture strictly in memory without changing other nodes', () => {
    const level = levelForJob('my-picture-go', 'band-6-8');
    if (level.copyNodeId === undefined) throw new Error('missing copyNodeId');
    const copied = withGalleryPictureCopy(level.desktop, level.copyNodeId, 'g-abc123');
    const node = copied.fs.nodes[level.copyNodeId];
    expect(node?.kind === 'picture' && node.pictureId).toBe('g-abc123');
    expect(level.desktop.fs.nodes[level.copyNodeId]).not.toEqual(node);
  });

  it('solves quiet-and-pond by muting sound and picking Pond', () => {
    const level = levelForJob('quiet-and-pond');
    const steps = jobSteps(level);
    const result = playSteps(
      level.desktop,
      steps,
      [
        () => ({ type: 'set-muted', muted: true }),
        () => ({ type: 'open-app', app: 'settings' }),
        () => ({ type: 'settings', windowId: 'w1', action: { type: 'set-wallpaper', value: 'pond' } }),
      ],
      { clipboard: createToyClipboard() },
    );
    expect(result.done).toBe(steps.length);
  });

  it('solves my-picture-go on band-9-12 by opening, renaming the copy, and moving it into a new folder', () => {
    const level = levelForJob('my-picture-go', 'band-9-12');
    const copyId = level.copyNodeId;
    if (copyId === undefined) throw new Error('missing copyNodeId');
    const steps = jobSteps(level);
    const result = playSteps(
      level.desktop,
      steps,
      [
        () => ({ type: 'open-app', app: 'file-explorer' }),
        () => ({ type: 'open-file', fileId: copyId }),
        () => ({ type: 'command', windowId: 'w1', command: 'new-folder' }),
        () => ({
          type: 'explorer',
          windowId: 'w1',
          action: { type: 'start-rename', nodeId: copyId },
        }),
        () => ({
          type: 'text',
          windowId: 'w1',
          field: 'rename',
          op: { type: 'select', anchor: 0, caret: 99 },
        }),
        () => ({
          type: 'text',
          windowId: 'w1',
          field: 'rename',
          op: { type: 'insert', text: 'Sunset' },
        }),
        () => ({
          type: 'explorer',
          windowId: 'w1',
          action: { type: 'commit-rename' },
        }),
      ],
      { clipboard: createToyClipboard() },
    );
    // Not done yet until moved into the new folder!
    expect(result.done).toBe(0);
    const newFolder = Object.values(result.state.fs.nodes).find(
      (node) => node.kind === 'folder' && !level.startingFolderIds.includes(node.id),
    );
    if (newFolder === undefined) throw new Error('missing created folder');
    const moved = playSteps(
      result.state,
      steps,
      [
        () => ({
          type: 'explorer',
          windowId: 'w1',
          action: { type: 'move', nodeId: copyId, toId: newFolder.id },
        }),
      ],
      { clipboard: createToyClipboard() },
    );
    expect(moved.done).toBe(steps.length);
    expect(nodeAtPath(moved.state.fs, 'New folder/Sunset')?.kind).toBe('picture');
  });

  it('solves trash-old-note by trashing Old note and opening New note', () => {
    const level = levelForJob('trash-old-note');
    const oldNote = nodeAtPath(level.desktop.fs, 'Notes/Old note');
    const newNote = nodeAtPath(level.desktop.fs, 'Notes/New note');
    if (oldNote === undefined || newNote === undefined) throw new Error('missing notes');
    const steps = jobSteps(level);
    const result = playSteps(
      level.desktop,
      steps,
      [
        () => ({ type: 'open-app', app: 'file-explorer' }),
        () => ({ type: 'explorer', windowId: 'w1', action: { type: 'select', nodeId: oldNote.id } }),
        () => ({ type: 'command', windowId: 'w1', command: 'delete' }),
        () => ({ type: 'open-file', fileId: newNote.id }),
      ],
      { clipboard: createToyClipboard() },
    );
    expect(result.done).toBe(steps.length);
  });

  it('requires the exact numeric answer for add-to-note and multiply-to-scores', () => {
    const env = { clipboard: createToyClipboard() };
    const mulLevel = generateLevel(30, 4, 'band-9-12');
    expect(mulLevel.job).toBe('multiply-to-scores');
    const seeds = nodeAtPath(mulLevel.desktop.fs, 'Notes/Seeds');
    if (seeds === undefined) throw new Error('missing Seeds note');
    for (const wrongText of [
      `Seeds: ${mulLevel.sumVariant.answer}0`,
      `Seeds: 1${mulLevel.sumVariant.answer}`,
      `Seeds: ${mulLevel.sumVariant.answer}.5`,
      `Seeds: -${mulLevel.sumVariant.answer}`,
      `Seeds: .${mulLevel.sumVariant.answer}`,
      `Seeds: ,${mulLevel.sumVariant.answer}`,
      `Seeds: ${mulLevel.sumVariant.answer}.`,
      `Seeds: ${mulLevel.sumVariant.answer} is wrong. Answer: 28`,
      `Seeds: ${mulLevel.sumVariant.answer} 28`,
      `.${mulLevel.sumVariant.answer}`,
      `${mulLevel.sumVariant.answer} seeds`,
    ]) {
      const steps = jobSteps(mulLevel);
      const played = playSteps(
        mulLevel.desktop,
        steps,
        [
          () => ({ type: 'open-file', fileId: seeds.id }),
          () => ({ type: 'text', windowId: 'w1', field: 'document', op: { type: 'select', anchor: 0, caret: 99 } }),
          () => ({ type: 'text', windowId: 'w1', field: 'document', op: { type: 'insert', text: wrongText } }),
          () => ({ type: 'command', windowId: 'w1', command: 'save' }),
        ],
        env,
      );
      expect(played.done, `should reject "${wrongText}"`).toBe(0);
    }
    for (const rightText of [
      mulLevel.sumVariant.answer,
      `  ${mulLevel.sumVariant.answer}  `,
      `Seeds: ${mulLevel.sumVariant.answer}`,
      `Seeds:  ${mulLevel.sumVariant.answer}  `,
    ]) {
      const rightSteps = jobSteps(mulLevel);
      const rightPlayed = playSteps(
        mulLevel.desktop,
        rightSteps,
        [
          () => ({ type: 'open-file', fileId: seeds.id }),
          () => ({ type: 'text', windowId: 'w1', field: 'document', op: { type: 'select', anchor: 0, caret: 99 } }),
          () => ({
            type: 'text',
            windowId: 'w1',
            field: 'document',
            op: { type: 'insert', text: rightText },
          }),
          () => ({ type: 'command', windowId: 'w1', command: 'save' }),
        ],
        env,
      );
      expect(rightPlayed.done, `should accept "${rightText}"`).toBe(rightSteps.length);
    }

    // write-and-play accepts Raindrops once the child adds a note to it and plays it.
    const writeLevel = generateLevel(20, 4, 'band-9-12');
    expect(writeLevel.job).toBe('write-and-play');
    const raindrops = nodeAtPath(writeLevel.desktop.fs, 'Music/Raindrops');
    if (raindrops === undefined) throw new Error('missing Raindrops');
    const writeSteps = jobSteps(writeLevel);
    const playedWithNote = playSteps(
      writeLevel.desktop,
      writeSteps,
      [
        () => ({ type: 'open-file', fileId: raindrops.id }),
        () => ({ type: 'music-box', windowId: 'w1', action: { type: 'toggle', step: 1, note: 0 } }),
        () => ({ type: 'command', windowId: 'w1', command: 'play' }),
      ],
      env,
    );
    expect(playedWithNote.done).toBe(writeSteps.length);

    // Finding 17: saving unchanged Raindrops as Copy, adding a note in a second Music box,
    // and playing unchanged Copy in the first must NOT pass.
    const copySteps = jobSteps(writeLevel);
    const playedUnchangedCopy = playSteps(
      writeLevel.desktop,
      copySteps,
      [
        () => ({ type: 'open-file', fileId: raindrops.id }),
        () => ({ type: 'command', windowId: 'w1', command: 'save-as' }),
        () => ({ type: 'text', windowId: 'w1', field: 'file-name', op: { type: 'select', anchor: 0, caret: 99 } }),
        () => ({ type: 'text', windowId: 'w1', field: 'file-name', op: { type: 'insert', text: 'Copy' } }),
        () => ({ type: 'dialog', windowId: 'w1', action: { type: 'confirm' } }),
        () => ({ type: 'open-app', app: 'music-box' }),
        () => ({ type: 'music-box', windowId: 'w2', action: { type: 'toggle', step: 0, note: 0 } }),
        () => ({ type: 'focus-window', windowId: 'w1' }),
        () => ({ type: 'command', windowId: 'w1', command: 'play' }),
      ],
      env,
    );
    expect(playedUnchangedCopy.done, 'unchanged Copy must not pass when note was added in another window').toBe(0);

    // Adding a note to Copy itself (after Save As) and playing Copy passes.
    const copyEditedSteps = jobSteps(writeLevel);
    const playedEditedCopy = playSteps(
      writeLevel.desktop,
      copyEditedSteps,
      [
        () => ({ type: 'open-file', fileId: raindrops.id }),
        () => ({ type: 'command', windowId: 'w1', command: 'save-as' }),
        () => ({ type: 'text', windowId: 'w1', field: 'file-name', op: { type: 'select', anchor: 0, caret: 99 } }),
        () => ({ type: 'text', windowId: 'w1', field: 'file-name', op: { type: 'insert', text: 'Copy' } }),
        () => ({ type: 'dialog', windowId: 'w1', action: { type: 'confirm' } }),
        () => ({ type: 'music-box', windowId: 'w1', action: { type: 'toggle', step: 1, note: 0 } }),
        () => ({ type: 'command', windowId: 'w1', command: 'play' }),
      ],
      env,
    );
    expect(playedEditedCopy.done, 'Copy with an added note must pass').toBe(copyEditedSteps.length);

    // Reopening Copy in another window after adding a note and saving also passes.
    const copyReopenSteps = jobSteps(writeLevel);
    const savedCopy = playSteps(
      writeLevel.desktop,
      copyReopenSteps,
      [
        () => ({ type: 'open-file', fileId: raindrops.id }),
        () => ({ type: 'command', windowId: 'w1', command: 'save-as' }),
        () => ({ type: 'text', windowId: 'w1', field: 'file-name', op: { type: 'select', anchor: 0, caret: 99 } }),
        () => ({ type: 'text', windowId: 'w1', field: 'file-name', op: { type: 'insert', text: 'Copy' } }),
        () => ({ type: 'dialog', windowId: 'w1', action: { type: 'confirm' } }),
        () => ({ type: 'music-box', windowId: 'w1', action: { type: 'toggle', step: 1, note: 0 } }),
        () => ({ type: 'command', windowId: 'w1', command: 'save' }),
        () => ({ type: 'close-window', windowId: 'w1' }),
      ],
      env,
    );
    const copyNode = nodeAtPath(savedCopy.state.fs, 'Music/Copy');
    if (copyNode === undefined) throw new Error('missing saved Copy');
    const replayedCopy = playSteps(
      savedCopy.state,
      copyReopenSteps,
      [
        () => ({ type: 'open-file', fileId: copyNode.id }),
        () => ({ type: 'command', windowId: 'w2', command: 'play' }),
      ],
      env,
    );
    expect(replayedCopy.done, 'reopened Copy with an added note must pass').toBe(copyReopenSteps.length);

    // Replacing Frog song with unchanged Raindrops must NOT pass.
    const frogSong = nodeAtPath(writeLevel.desktop.fs, 'Music/Frog song');
    if (frogSong === undefined) throw new Error('missing Frog song');
    const replaceSteps = jobSteps(writeLevel);
    const replacedUnchanged = playSteps(
      writeLevel.desktop,
      replaceSteps,
      [
        () => ({ type: 'open-file', fileId: raindrops.id }),
        () => ({ type: 'command', windowId: 'w1', command: 'save-as' }),
        () => ({ type: 'text', windowId: 'w1', field: 'file-name', op: { type: 'select', anchor: 0, caret: 99 } }),
        () => ({ type: 'text', windowId: 'w1', field: 'file-name', op: { type: 'insert', text: 'Frog song' } }),
        () => ({ type: 'dialog', windowId: 'w1', action: { type: 'confirm' } }),
        () => ({ type: 'dialog', windowId: 'w1', action: { type: 'confirm' } }),
        () => ({ type: 'command', windowId: 'w1', command: 'play' }),
      ],
      env,
    );
    expect(replacedUnchanged.done, 'replacing another tune with unchanged Raindrops must not pass').toBe(0);

    // F19 defect 4: replacing an open file must keep the other open window's starting tune intact.
    const swapSteps = jobSteps(writeLevel);
    const swapState = playSteps(
      writeLevel.desktop,
      swapSteps,
      [
        () => ({ type: 'open-file', fileId: raindrops.id }),
        () => ({ type: 'open-file', fileId: frogSong.id }),
        () => ({ type: 'command', windowId: 'w2', command: 'save-as' }),
        () => ({ type: 'text', windowId: 'w2', field: 'file-name', op: { type: 'select', anchor: 0, caret: 99 } }),
        () => ({ type: 'text', windowId: 'w2', field: 'file-name', op: { type: 'insert', text: 'Raindrops' } }),
        () => ({ type: 'dialog', windowId: 'w2', action: { type: 'confirm' } }),
        () => ({ type: 'dialog', windowId: 'w2', action: { type: 'confirm' } }),
        () => ({ type: 'close-window', windowId: 'w2' }),
        // Remove only cell (0,4) from Raindrops in w1, save, and play: NO note was added.
        () => ({ type: 'music-box', windowId: 'w1', action: { type: 'toggle', step: 0, note: 4 } }),
        () => ({ type: 'command', windowId: 'w1', command: 'save' }),
        () => ({ type: 'command', windowId: 'w1', command: 'play' }),
      ],
      env,
    );
    expect(swapState.done, 'removing a note from w1 after w2 replaced Raindrops must not pass').toBe(0);

    // Removing both original notes and adding (0,1) in w1, saving, and playing MUST pass.
    const swapAdded = playSteps(
      swapState.state,
      swapSteps,
      [
        () => ({ type: 'music-box', windowId: 'w1', action: { type: 'toggle', step: 3, note: 1 } }),
        () => ({ type: 'music-box', windowId: 'w1', action: { type: 'toggle', step: 0, note: 1 } }),
        () => ({ type: 'command', windowId: 'w1', command: 'save' }),
        () => ({ type: 'command', windowId: 'w1', command: 'play' }),
      ],
      env,
    );
    expect(swapAdded.done, 'adding (0,1) to w1 after removing its original notes must pass').toBe(swapSteps.length);

    // F19 defect 3: every printable non-digit keyboard key before, between, or after digits must fail.
    const nonDigits = Array.from({ length: 126 - 32 + 1 }, (_, i) => String.fromCharCode(32 + i)).filter(
      (ch) => !(ch >= '0' && ch <= '9'),
    );
    for (const ch of nonDigits) {
      const a = mulLevel.sumVariant.answer;
      for (const bad of [`${ch}${a}`, `${a[0] ?? ''}${ch}${a.slice(1)}`, `${a}${ch}`]) {
        if (bad.trim() === a) continue;
        const steps = jobSteps(mulLevel);
        const played = playSteps(
          mulLevel.desktop,
          steps,
          [
            () => ({ type: 'open-file', fileId: seeds.id }),
            () => ({ type: 'text', windowId: 'w1', field: 'document', op: { type: 'select', anchor: 0, caret: 99 } }),
            () => ({ type: 'text', windowId: 'w1', field: 'document', op: { type: 'insert', text: `Seeds: ${bad}` } }),
            () => ({ type: 'command', windowId: 'w1', command: 'save' }),
          ],
          env,
        );
        expect(played.done, `Seeds should reject ${JSON.stringify(bad)}`).toBe(0);
      }
    }
    const addSeed7 = generateLevel(7, 4, 'band-9-12');
    expect(addSeed7.job).toBe('add-to-note');
    const caretPlayed = playSteps(
      addSeed7.desktop,
      jobSteps(addSeed7),
      [
        () => ({ type: 'open-app', app: 'notepad' }),
        () => ({ type: 'text', windowId: 'w1', field: 'document', op: { type: 'insert', text: '4^1' } }),
        () => ({ type: 'command', windowId: 'w1', command: 'save-as' }),
        () => ({ type: 'text', windowId: 'w1', field: 'file-name', op: { type: 'insert', text: 'Total' } }),
        () => ({ type: 'dialog', windowId: 'w1', action: { type: 'confirm' } }),
      ],
      env,
    );
    expect(caretPlayed.done, 'Total should reject "4^1"').toBe(0);

    // F19 defect 4: randomized model test checking each window keeps its starting tune across
    // open, edit, save, save-as, replace, close, and play in random order.
    const random = createRandom(19_004);
    const mismatches: string[] = [];
    for (let trial = 0; trial < 40; trial += 1) {
      const steps = jobSteps(writeLevel);
      let state = writeLevel.desktop;
      const modelFileBase = new Map<string, Tune>();
      for (const node of Object.values(state.fs.nodes)) {
        if (node.kind === 'tune') modelFileBase.set(node.id, node.tune);
      }
      const modelWinBase = new Map<string, Tune>();
      const localEnv = { clipboard: createToyClipboard() };
      let fileCounter = 0;
      const stepEvents = (action: Parameters<typeof reduce>[1]) => {
        const next = reduce(state, action, localEnv);
        for (const ev of next.events) {
          if (ev.type === 'window-opened' && ev.app === 'music-box') {
            modelWinBase.set(ev.windowId, emptyTune());
          } else if (ev.type === 'file-opened') {
            const node = next.state.fs.nodes[ev.nodeId];
            if (node?.kind === 'tune') modelWinBase.set(ev.windowId, modelFileBase.get(ev.nodeId) ?? emptyTune());
          } else if (ev.type === 'file-saved' && ev.kind === 'tune') {
            const base = modelWinBase.get(ev.windowId) ?? emptyTune();
            modelFileBase.set(ev.nodeId, base);
            modelWinBase.set(ev.windowId, base);
          } else if (ev.type === 'window-closed') {
            modelWinBase.delete(ev.windowId);
          }
        }
        state = next.state;
        const doneNow = steps[0]?.done(state, next.events) === true;
        return { events: next.events, doneNow };
      };
      for (let move = 0; move < 18; move += 1) {
        const musicWins = state.windows.filter((w) => w.app.kind === 'music-box');
        const tuneFiles = Object.values(state.fs.nodes).filter((n) => n.kind === 'tune');
        const op = random.int(0, 6);
        let outcome: { events: ReturnType<typeof reduce>['events']; doneNow: boolean } | null = null;
        if (op === 0 && state.windows.length < 4) {
          outcome = stepEvents({ type: 'open-app', app: 'music-box' });
        } else if (op === 1 && state.windows.length < 4 && tuneFiles.length > 0) {
          outcome = stepEvents({ type: 'open-file', fileId: random.pick(tuneFiles).id });
        } else if (op === 2 && musicWins.length > 0) {
          const w = random.pick(musicWins);
          outcome = stepEvents({
            type: 'music-box',
            windowId: w.id,
            action: { type: 'toggle', step: random.int(0, 7), note: random.int(0, 4) },
          });
        } else if (op === 3 && musicWins.length > 0) {
          const w = random.pick(musicWins);
          outcome = stepEvents({ type: 'command', windowId: w.id, command: 'save' });
          const app = state.windows.find((win) => win.id === w.id)?.app;
          if (app?.kind === 'music-box' && app.dialog !== null) {
            stepEvents({ type: 'dialog', windowId: w.id, action: { type: 'cancel' } });
          }
        } else if (op === 4 && musicWins.length > 0) {
          const w = random.pick(musicWins);
          const replaceTarget = random.int(0, 1) === 0 && tuneFiles.length > 0 ? random.pick(tuneFiles) : null;
          fileCounter += 1;
          const name = replaceTarget === null ? `Mix ${String(fileCounter)}` : replaceTarget.name;
          stepEvents({ type: 'command', windowId: w.id, command: 'save-as' });
          stepEvents({
            type: 'text',
            windowId: w.id,
            field: 'file-name',
            op: { type: 'select', anchor: 0, caret: 99 },
          });
          stepEvents({ type: 'text', windowId: w.id, field: 'file-name', op: { type: 'insert', text: name } });
          stepEvents({ type: 'dialog', windowId: w.id, action: { type: 'confirm' } });
          const afterConfirm = state.windows.find((win) => win.id === w.id)?.app;
          if (
            afterConfirm?.kind === 'music-box' &&
            afterConfirm.dialog?.replaceId !== null &&
            afterConfirm.dialog !== null
          ) {
            outcome = stepEvents({ type: 'dialog', windowId: w.id, action: { type: 'confirm' } });
          } else if (afterConfirm?.kind === 'music-box' && afterConfirm.dialog !== null) {
            stepEvents({ type: 'dialog', windowId: w.id, action: { type: 'cancel' } });
          }
        } else if (op === 5 && musicWins.length > 0) {
          const w = random.pick(musicWins);
          outcome = stepEvents({ type: 'close-window', windowId: w.id });
          const afterClose = state.windows.find((win) => win.id === w.id)?.app;
          if (afterClose?.kind === 'music-box' && afterClose.dialog?.mode === 'save-changes') {
            stepEvents({ type: 'dialog', windowId: w.id, action: { type: 'discard' } });
          }
        } else if (musicWins.length > 0) {
          const w = random.pick(musicWins);
          outcome = stepEvents({ type: 'command', windowId: w.id, command: 'play' });
          const expectedDone = state.windows.some((win) => {
            if (win.app.kind !== 'music-box') return false;
            const hasNotes = win.app.tune.steps.some((s) => s.some(Boolean));
            if (!win.app.playing || !hasNotes) return false;
            return hasAddedNote(win.app.tune, modelWinBase.get(win.id) ?? tuneFrom([]));
          });
          if (outcome.doneNow !== expectedDone) {
            mismatches.push(
              `trial ${String(trial)} move ${String(move)}: got ${String(outcome.doneNow)}, expected ${String(expectedDone)}`,
            );
          }
        }
        if (outcome?.doneNow === true) break;
      }
    }
    expect(mismatches).toEqual([]);

    // my-picture-go on band-9-12 must also require opening the picture, not just renaming and moving.
    const picLevel = levelForJob('my-picture-go', 'band-9-12');
    const copyId = picLevel.copyNodeId;
    if (copyId === undefined) throw new Error('missing copyNodeId');
    const picSteps = jobSteps(picLevel);
    const renamedNoOpen = playSteps(
      picLevel.desktop,
      picSteps,
      [
        () => ({ type: 'open-app', app: 'file-explorer' }),
        () => ({ type: 'command', windowId: 'w1', command: 'new-folder' }),
        () => ({ type: 'explorer', windowId: 'w1', action: { type: 'start-rename', nodeId: copyId } }),
        () => ({ type: 'text', windowId: 'w1', field: 'rename', op: { type: 'select', anchor: 0, caret: 99 } }),
        () => ({ type: 'text', windowId: 'w1', field: 'rename', op: { type: 'insert', text: 'Sunset' } }),
        () => ({ type: 'explorer', windowId: 'w1', action: { type: 'commit-rename' } }),
      ],
      env,
    );
    const newFolder = Object.values(renamedNoOpen.state.fs.nodes).find(
      (node) => node.kind === 'folder' && !picLevel.startingFolderIds.includes(node.id),
    );
    if (newFolder === undefined) throw new Error('missing created folder');
    const movedNoOpen = playSteps(
      renamedNoOpen.state,
      picSteps,
      [() => ({ type: 'explorer', windowId: 'w1', action: { type: 'move', nodeId: copyId, toId: newFolder.id } })],
      env,
    );
    expect(movedNoOpen.done).toBe(0);

    const addLevel = levelForJob('add-to-note');
    for (const wrongText of [
      `Total: ${addLevel.sumVariant.answer}0`,
      `Total: ${addLevel.sumVariant.answer}`,
      `1${addLevel.sumVariant.answer}`,
      `${addLevel.sumVariant.answer}.5`,
      `.${addLevel.sumVariant.answer}`,
      `,${addLevel.sumVariant.answer}`,
      `${addLevel.sumVariant.answer} is wrong. Answer: 99`,
      `${addLevel.sumVariant.answer} 99`,
    ]) {
      const steps = jobSteps(addLevel);
      const played = playSteps(
        addLevel.desktop,
        steps,
        [
          () => ({ type: 'open-app', app: 'notepad' }),
          () => ({ type: 'text', windowId: 'w1', field: 'document', op: { type: 'insert', text: wrongText } }),
          () => ({ type: 'command', windowId: 'w1', command: 'save-as' }),
          () => ({ type: 'text', windowId: 'w1', field: 'file-name', op: { type: 'insert', text: 'Total' } }),
          () => ({ type: 'dialog', windowId: 'w1', action: { type: 'confirm' } }),
        ],
        env,
      );
      expect(played.done, `should reject "${wrongText}"`).toBe(0);
    }
    for (const rightText of [addLevel.sumVariant.answer, `  ${addLevel.sumVariant.answer}  `]) {
      const steps = jobSteps(addLevel);
      const played = playSteps(
        addLevel.desktop,
        steps,
        [
          () => ({ type: 'open-app', app: 'notepad' }),
          () => ({ type: 'text', windowId: 'w1', field: 'document', op: { type: 'insert', text: rightText } }),
          () => ({ type: 'command', windowId: 'w1', command: 'save-as' }),
          () => ({ type: 'text', windowId: 'w1', field: 'file-name', op: { type: 'insert', text: 'Total' } }),
          () => ({ type: 'dialog', windowId: 'w1', action: { type: 'confirm' } }),
        ],
        env,
      );
      expect(played.done, `should accept "${rightText}"`).toBe(steps.length);
    }
  });

  it('requires real work on the right item across every job in JOB_ORDER', () => {
    const env = { clipboard: createToyClipboard() };

    const cases: Readonly<
      Record<
        (typeof JOB_ORDER)[number],
        {
          readonly band?: 'band-6-8' | 'band-9-12';
          readonly wrongAction: (
            level: ToyComputerJobsLevel,
          ) => (() => Parameters<typeof playSteps>[2][number] extends (s: never) => infer A ? A : never)[];
          readonly otherItem: (
            level: ToyComputerJobsLevel,
          ) => (() => Parameters<typeof playSteps>[2][number] extends (s: never) => infer A ? A : never)[];
        }
      >
    > = {
      'add-to-note': {
        wrongAction: (l) => [
          () => ({ type: 'open-app', app: 'notepad' }),
          () => ({
            type: 'text',
            windowId: 'w1',
            field: 'document',
            op: { type: 'insert', text: `${l.sumVariant.answer}0` },
          }),
          () => ({ type: 'command', windowId: 'w1', command: 'save-as' }),
          () => ({ type: 'text', windowId: 'w1', field: 'file-name', op: { type: 'insert', text: 'Total' } }),
          () => ({ type: 'dialog', windowId: 'w1', action: { type: 'confirm' } }),
        ],
        otherItem: (l) => [
          () => ({ type: 'open-app', app: 'notepad' }),
          () => ({
            type: 'text',
            windowId: 'w1',
            field: 'document',
            op: { type: 'insert', text: l.sumVariant.answer },
          }),
          () => ({ type: 'command', windowId: 'w1', command: 'save-as' }),
          () => ({ type: 'text', windowId: 'w1', field: 'file-name', op: { type: 'insert', text: 'Other' } }),
          () => ({ type: 'dialog', windowId: 'w1', action: { type: 'confirm' } }),
        ],
      },
      'find-frog-song': {
        wrongAction: (l) => [() => ({ type: 'open-file', fileId: needId(l, 'Music/Frog song') })],
        otherItem: (l) => [
          () => ({ type: 'open-file', fileId: needId(l, 'Music/Raindrops') }),
          () => ({ type: 'command', windowId: 'w1', command: 'play' }),
        ],
      },
      'folder-for-paintings': {
        wrongAction: () => [
          () => ({ type: 'open-app', app: 'file-explorer' }),
          () => ({ type: 'command', windowId: 'w1', command: 'new-folder' }),
          () => ({ type: 'explorer', windowId: 'w1', action: { type: 'commit-rename' } }),
        ],
        otherItem: (l) => [
          () => ({ type: 'open-app', app: 'file-explorer' }),
          () => ({
            type: 'explorer',
            windowId: 'w1',
            action: { type: 'move', nodeId: needId(l, 'Butterfly'), toId: needId(l, 'Pictures') },
          }),
        ],
      },
      'my-picture-go': {
        band: 'band-6-8',
        wrongAction: (l) => [
          () => ({ type: 'open-app', app: 'file-explorer' }),
          () => ({ type: 'explorer', windowId: 'w1', action: { type: 'start-rename', nodeId: l.copyNodeId ?? '' } }),
          () => ({ type: 'text', windowId: 'w1', field: 'rename', op: { type: 'select', anchor: 0, caret: 99 } }),
          () => ({ type: 'text', windowId: 'w1', field: 'rename', op: { type: 'insert', text: 'Sunset' } }),
          () => ({ type: 'explorer', windowId: 'w1', action: { type: 'commit-rename' } }),
        ],
        otherItem: (l) => [
          () => ({ type: 'open-file', fileId: needId(l, 'Pictures/Fox') }),
          () => ({ type: 'open-app', app: 'file-explorer' }),
          () => ({
            type: 'explorer',
            windowId: 'w2',
            action: { type: 'start-rename', nodeId: needId(l, 'Pictures/Fox') },
          }),
          () => ({ type: 'text', windowId: 'w2', field: 'rename', op: { type: 'select', anchor: 0, caret: 99 } }),
          () => ({ type: 'text', windowId: 'w2', field: 'rename', op: { type: 'insert', text: 'Sunset' } }),
          () => ({ type: 'explorer', windowId: 'w2', action: { type: 'commit-rename' } }),
        ],
      },
      'save-animal-list': {
        wrongAction: () => [
          () => ({ type: 'open-app', app: 'notepad' }),
          () => ({ type: 'text', windowId: 'w1', field: 'document', op: { type: 'insert', text: 'fox only' } }),
          () => ({ type: 'command', windowId: 'w1', command: 'save-as' }),
          () => ({ type: 'text', windowId: 'w1', field: 'file-name', op: { type: 'insert', text: 'Animals' } }),
          () => ({ type: 'dialog', windowId: 'w1', action: { type: 'confirm' } }),
        ],
        otherItem: () => [
          () => ({ type: 'open-app', app: 'notepad' }),
          () => ({ type: 'text', windowId: 'w1', field: 'document', op: { type: 'insert', text: 'fox and owl' } }),
          () => ({ type: 'command', windowId: 'w1', command: 'save-as' }),
          () => ({ type: 'text', windowId: 'w1', field: 'file-name', op: { type: 'insert', text: 'Pets' } }),
          () => ({ type: 'dialog', windowId: 'w1', action: { type: 'confirm' } }),
        ],
      },
      'copy-note-to-note': {
        wrongAction: (l) => [() => ({ type: 'open-file', fileId: needId(l, 'Notes/Clue') })],
        otherItem: (l) => [
          () => ({ type: 'open-file', fileId: needId(l, 'Notes/Answer') }),
          () => ({ type: 'text', windowId: 'w1', field: 'document', op: { type: 'insert', text: 'candle' } }),
          () => ({ type: 'command', windowId: 'w1', command: 'save' }),
        ],
      },
      'restore-missing-pic': {
        wrongAction: (l) => [
          () => ({ type: 'open-app', app: 'file-explorer' }),
          () => ({ type: 'explorer', windowId: 'w1', action: { type: 'select', nodeId: trashId(l, 'Sunflower') } }),
          () => ({ type: 'command', windowId: 'w1', command: 'restore' }),
        ],
        otherItem: (l) => [() => ({ type: 'open-file', fileId: needId(l, 'Pictures/Fox') })],
      },
      'trash-old-note': {
        wrongAction: (l) => [() => ({ type: 'open-file', fileId: needId(l, 'Notes/Old note') })],
        otherItem: (l) => [
          () => ({ type: 'open-app', app: 'file-explorer' }),
          () => ({ type: 'explorer', windowId: 'w1', action: { type: 'select', nodeId: needId(l, 'Notes/New note') } }),
          () => ({ type: 'command', windowId: 'w1', command: 'delete' }),
          () => ({ type: 'open-file', fileId: needId(l, 'Notes/Old note') }),
        ],
      },
      'quiet-and-pond': {
        wrongAction: () => [() => ({ type: 'set-muted', muted: true })],
        otherItem: () => [
          () => ({ type: 'set-muted', muted: true }),
          () => ({ type: 'open-app', app: 'settings' }),
          () => ({ type: 'settings', windowId: 'w1', action: { type: 'set-wallpaper', value: 'hills' } }),
        ],
      },
      'write-and-play': {
        wrongAction: (l) => [
          () => ({ type: 'open-file', fileId: needId(l, 'Music/Raindrops') }),
          () => ({ type: 'command', windowId: 'w1', command: 'play' }),
        ],
        otherItem: (l) => [
          () => ({ type: 'open-file', fileId: needId(l, 'Music/Frog song') }),
          () => ({ type: 'command', windowId: 'w1', command: 'play' }),
        ],
      },
      'multiply-to-scores': {
        wrongAction: (l) => [
          () => ({ type: 'open-file', fileId: needId(l, 'Notes/Seeds') }),
          () => ({
            type: 'text',
            windowId: 'w1',
            field: 'document',
            op: { type: 'insert', text: `${l.sumVariant.answer}0` },
          }),
          () => ({ type: 'command', windowId: 'w1', command: 'save' }),
        ],
        otherItem: (l) => [
          () => ({ type: 'open-app', app: 'notepad' }),
          () => ({
            type: 'text',
            windowId: 'w1',
            field: 'document',
            op: { type: 'insert', text: l.sumVariant.answer },
          }),
          () => ({ type: 'command', windowId: 'w1', command: 'save-as' }),
          () => ({ type: 'text', windowId: 'w1', field: 'file-name', op: { type: 'insert', text: 'Other' } }),
          () => ({ type: 'dialog', windowId: 'w1', action: { type: 'confirm' } }),
        ],
      },
      'move-and-rename-boat': {
        wrongAction: (l) => [
          () => ({ type: 'open-app', app: 'file-explorer' }),
          () => ({ type: 'explorer', windowId: 'w1', action: { type: 'start-rename', nodeId: needId(l, 'Boat') } }),
          () => ({ type: 'text', windowId: 'w1', field: 'rename', op: { type: 'select', anchor: 0, caret: 99 } }),
          () => ({ type: 'text', windowId: 'w1', field: 'rename', op: { type: 'insert', text: 'Harbor' } }),
          () => ({ type: 'explorer', windowId: 'w1', action: { type: 'commit-rename' } }),
        ],
        otherItem: (l) => [
          () => ({ type: 'open-app', app: 'file-explorer' }),
          () => ({
            type: 'explorer',
            windowId: 'w1',
            action: { type: 'start-rename', nodeId: needId(l, 'Pictures/Fox') },
          }),
          () => ({ type: 'text', windowId: 'w1', field: 'rename', op: { type: 'select', anchor: 0, caret: 99 } }),
          () => ({ type: 'text', windowId: 'w1', field: 'rename', op: { type: 'insert', text: 'Harbor' } }),
          () => ({ type: 'explorer', windowId: 'w1', action: { type: 'commit-rename' } }),
        ],
      },
    };

    for (const job of JOB_ORDER) {
      const spec = cases[job];
      const level = levelForJob(job, spec.band ?? 'band-9-12');
      // 1. Doing nothing must not finish it.
      const nothing = playSteps(level.desktop, jobSteps(level), [], env);
      expect(nothing.done, `${job}: doing nothing`).toBe(0);
      // 2. Different action on the right item must not finish it.
      const wrong = playSteps(level.desktop, jobSteps(level), spec.wrongAction(level), env);
      expect(wrong.done, `${job}: different action on right item`).toBe(0);
      // 3. Right action on another item must not finish it.
      const other = playSteps(level.desktop, jobSteps(level), spec.otherItem(level), env);
      expect(other.done, `${job}: right action on another item`).toBe(0);
    }
  });
});
