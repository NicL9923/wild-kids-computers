import { describe, expect, it } from 'vitest';
import { createToyClipboard } from '../../../app/inputGuards.ts';
import { buildDesktop, note, pathId, tune } from './build.ts';
import { reduceAll, type DesktopAction, type DesktopEnv } from './desktop.ts';
import { getNode, nodeAtPath } from './fileSystem.ts';
import { findWindow, type DesktopState, type MusicBoxState, type NotepadState } from './state.ts';

const env = (unsavedNotes?: DesktopEnv['unsavedNotes']): DesktopEnv => ({
  clipboard: createToyClipboard(),
  unsavedNotes,
});

function play(state: DesktopState, mode: DesktopEnv['unsavedNotes'], ...actions: DesktopAction[]) {
  return reduceAll(state, actions, env(mode));
}

const close: DesktopAction = { type: 'close-window', windowId: 'w1' };
const closeCommand: DesktopAction = { type: 'command', windowId: 'w1', command: 'close' };
const dialog = (action: Extract<DesktopAction, { type: 'dialog' }>['action']): DesktopAction => ({
  type: 'dialog',
  windowId: 'w1',
  action,
});
const typing = (field: 'document' | 'file-name', text: string): DesktopAction[] =>
  Array.from(text, (character) => ({ type: 'text', windowId: 'w1', field, op: { type: 'insert', text: character } }));

function notepad(state: DesktopState, windowId = 'w1'): NotepadState | undefined {
  const app = findWindow(state, windowId)?.app;
  return app?.kind === 'notepad' ? app : undefined;
}

const unsaved = () => buildDesktop({ windows: [{ app: 'notepad', text: 'I like frogs.' }] });

describe('closing a note that was not saved, for older children', () => {
  it.each([
    ['the close button', close],
    ['File, then Close, or its shortcut', closeCommand],
  ])('asks first after %s', (_label, action) => {
    const { state, events } = play(unsaved(), 'ask', action);
    expect(notepad(state)?.dialog?.mode).toBe('save-changes');
    expect(events).toContainEqual({ type: 'dialog-opened', windowId: 'w1', mode: 'save-changes' });
    expect(events.map((event) => event.type)).not.toContain('window-closed');
  });

  it('closes a note with nothing new at once', () => {
    const saved = buildDesktop({ files: { Frogs: note('ribbit') }, windows: [{ file: 'Frogs' }] });
    expect(play(saved, 'ask', close).state.windows).toEqual([]);
  });

  it('keeps the note open on Cancel', () => {
    const { state } = play(unsaved(), 'ask', close, dialog({ type: 'cancel' }));
    expect(notepad(state)).toMatchObject({ dialog: null, editor: { text: 'I like frogs.' } });
  });

  it('asks once, however often Close is pressed', () => {
    const asked = play(unsaved(), 'ask', close).state;
    expect(play(asked, 'ask', close).state).toBe(asked);
  });

  it("throws the note away on Don't save", () => {
    const { state, events } = play(unsaved(), 'ask', close, dialog({ type: 'discard' }));
    expect(state.windows).toEqual([]);
    expect(events).toContainEqual({ type: 'window-closed', windowId: 'w1', app: 'notepad', unsavedChanges: true });
  });

  it('names a new note, saves it, and then closes', () => {
    const naming = play(unsaved(), 'ask', close, dialog({ type: 'confirm' })).state;
    expect(notepad(naming)?.dialog?.mode).toBe('save-as');
    const { state, events } = play(naming, 'ask', ...typing('file-name', 'Frogs'), dialog({ type: 'confirm' }));
    expect(state.windows).toEqual([]);
    expect(nodeAtPath(state.fs, 'Frogs')).toMatchObject({ text: 'I like frogs.' });
    expect(events.map((event) => event.type)).toEqual(
      expect.arrayContaining(['file-saved', 'dialog-closed', 'window-closed']),
    );
  });

  it('stays open when the name box is cancelled', () => {
    const { state } = play(unsaved(), 'ask', close, dialog({ type: 'confirm' }), dialog({ type: 'cancel' }));
    expect(notepad(state)).toMatchObject({ dialog: null });
    expect(
      play(
        state,
        'ask',
        { type: 'command', windowId: 'w1', command: 'save-as' },
        ...typing('file-name', 'A'),
        dialog({ type: 'confirm' }),
      ).state.windows,
    ).toHaveLength(1);
  });

  it('saves a saved note over itself and closes', () => {
    const start = buildDesktop({ files: { Frogs: note('ribbit') }, windows: [{ file: 'Frogs' }] });
    const { state } = play(start, 'ask', ...typing('document', '!'), close, dialog({ type: 'confirm' }));
    expect(state.windows).toEqual([]);
    expect(getNode(state.fs, pathId(state, 'Frogs'))).toMatchObject({ text: 'ribbit!' });
  });
});

describe('closing a note that was not saved, for ages 3 to 5', () => {
  const open: DesktopAction = { type: 'open-app', app: 'notepad' };

  it('closes at once and brings the note back when the notepad opens again', () => {
    const closed = play(unsaved(), 'keep', close);
    expect(closed.state.windows).toEqual([]);
    const reopened = play(closed.state, 'keep', open).state;
    expect(notepad(reopened, reopened.windows.at(-1)?.id)?.editor.text).toBe('I like frogs.');
  });

  it('brings it back once, not into every notepad after', () => {
    const twice = play(unsaved(), 'keep', close, open, open).state;
    const texts = twice.windows.map((window) => notepad(twice, window.id)?.editor.text);
    expect(texts).toEqual(['I like frogs.', '']);
  });

  it('brings back the changes to a note opened again from its file', () => {
    const start = buildDesktop({ files: { Frogs: note('ribbit') }, windows: [{ file: 'Frogs' }] });
    const file = pathId(start, 'Frogs');
    const closed = play(start, 'keep', ...typing('document', '!'), close).state;
    const reopened = play(closed, 'keep', { type: 'open-file', fileId: file }).state;
    expect(notepad(reopened, reopened.windows.at(-1)?.id)).toMatchObject({ fileId: file, editor: { text: 'ribbit!' } });
  });

  it('forgets nothing when an empty notepad closes afterwards', () => {
    const closed = play(unsaved(), 'keep', close).state;
    const other = play(closed, 'keep', { type: 'open-app', app: 'calculator' }).state;
    const reopened = play(other, 'keep', open).state;
    expect(notepad(reopened, reopened.windows.at(-1)?.id)?.editor.text).toBe('I like frogs.');
  });
});

const toggle = (step: number, windowId = 'w1'): DesktopAction => ({
  type: 'music-box',
  windowId,
  action: { type: 'toggle', step, note: 0 },
});

function musicBox(state: DesktopState, windowId = state.windows.at(-1)?.id ?? ''): MusicBoxState | undefined {
  const app = findWindow(state, windowId)?.app;
  return app?.kind === 'music-box' ? app : undefined;
}

const unsavedTune = () => play(buildDesktop({ windows: [{ app: 'music-box' }] }), 'ask', toggle(2)).state;
const sounding = (app: MusicBoxState | undefined) =>
  app?.tune.steps.flatMap((notes, step) => (notes.some(Boolean) ? [step] : []));

describe('closing a tune that was not saved', () => {
  it('asks older children first, and stops the music while it asks', () => {
    const playing = play(unsavedTune(), 'ask', { type: 'command', windowId: 'w1', command: 'play' }).state;
    const { state, events } = play(playing, 'ask', close);
    expect(musicBox(state)).toMatchObject({ playing: false, dialog: { mode: 'save-changes' } });
    expect(events.map((event) => event.type)).toEqual(expect.arrayContaining(['playback-changed', 'dialog-opened']));
    expect(events.map((event) => event.type)).not.toContain('window-closed');
  });

  it("throws it away only on Don't save, and keeps it on Cancel", () => {
    const asked = play(unsavedTune(), 'ask', close).state;
    expect(musicBox(play(asked, 'ask', dialog({ type: 'cancel' })).state)).toMatchObject({ dialog: null });
    expect(play(asked, 'ask', dialog({ type: 'discard' })).state.windows).toEqual([]);
  });

  it('names a new tune, saves it, and then closes', () => {
    const { state, events } = play(
      unsavedTune(),
      'ask',
      close,
      dialog({ type: 'confirm' }),
      ...typing('file-name', 'Hum'),
      dialog({ type: 'confirm' }),
    );
    expect(state.windows).toEqual([]);
    expect(nodeAtPath(state.fs, 'Hum')).toMatchObject({ kind: 'tune' });
    expect(events).toContainEqual({ type: 'window-closed', windowId: 'w1', app: 'music-box', unsavedChanges: false });
  });

  it('keeps the youngest child\u2019s tune and brings it back with the music box', () => {
    const closed = play(unsavedTune(), 'keep', close);
    expect(closed.state.windows).toEqual([]);
    const reopened = play(closed.state, 'keep', { type: 'open-app', app: 'music-box' }).state;
    expect(sounding(musicBox(reopened))).toEqual([2]);
  });

  it('brings back the changes to a tune opened again from its file', () => {
    const start = buildDesktop({ files: { Hum: tune([[1, 0]]) }, windows: [{ file: 'Hum' }] });
    const closed = play(start, 'keep', toggle(5), close).state;
    const reopened = play(closed, 'keep', { type: 'open-file', fileId: pathId(start, 'Hum') }).state;
    expect(sounding(musicBox(reopened))).toEqual([1, 5]);
  });
});

const launch = (app: 'notepad' | 'music-box'): DesktopAction => ({ type: 'open-app', app });
const texts = (state: DesktopState) => state.windows.map((window) => notepad(state, window.id)?.editor.text);

describe('more than one unsaved thing closed, for ages 3 to 5', () => {
  it('keeps every note, the latest coming back first', () => {
    const two = buildDesktop({
      windows: [
        { app: 'notepad', text: 'frogs' },
        { app: 'notepad', text: 'bees' },
      ],
    });
    const closed = play(two, 'keep', close, { type: 'close-window', windowId: 'w2' }).state;
    expect(texts(play(closed, 'keep', launch('notepad'), launch('notepad'), launch('notepad')).state)).toEqual([
      'bees',
      'frogs',
      '',
    ]);
  });

  it('keeps a note and a tune apart', () => {
    const both = play(
      buildDesktop({ windows: [{ app: 'notepad', text: 'frogs' }, { app: 'music-box' }] }),
      'keep',
      toggle(2, 'w2'),
      close,
      { type: 'close-window', windowId: 'w2' },
      launch('notepad'),
    ).state;
    expect(texts(both)).toEqual(['frogs']);
    expect(sounding(musicBox(play(both, 'keep', launch('music-box')).state))).toEqual([2]);
  });

  it('brings a kept change back when its file is opened into a blank notepad', () => {
    const start = buildDesktop({ files: { Frogs: note('ribbit') }, windows: [{ file: 'Frogs' }] });
    const file = pathId(start, 'Frogs');
    const { state } = play(start, 'keep', ...typing('document', '!'), close, launch('notepad'), launch('notepad'), {
      type: 'command',
      windowId: 'w3',
      command: 'open',
    });
    // The first notepad took the kept change back, so the second is blank.
    expect(texts(state)).toEqual(['ribbit!', '']);
    const again = play(
      start,
      'keep',
      launch('notepad'),
      ...typing('document', '!'),
      close,
      { type: 'command', windowId: 'w2', command: 'open' },
      { type: 'dialog', windowId: 'w2', action: { type: 'select', nodeId: file } },
      { type: 'dialog', windowId: 'w2', action: { type: 'confirm' } },
    ).state;
    expect(again.windows.map((window) => window.id)).toEqual(['w2']);
    expect(notepad(again, 'w2')).toMatchObject({ fileId: file, editor: { text: 'ribbit!' }, savedText: 'ribbit' });
  });
});

describe('a window that closes right after saving', () => {
  it.each([
    ['from "Save your note?"', [close, dialog({ type: 'confirm' })]],
    [
      'from the name box',
      [close, dialog({ type: 'confirm' }), ...typing('file-name', 'A'), dialog({ type: 'confirm' })],
    ],
  ])('says nothing was left unsaved, %s', (label, actions) => {
    const saved = buildDesktop({ files: { Frogs: note('ribbit') }, windows: [{ file: 'Frogs' }] });
    const start = label === 'from the name box' ? unsaved() : play(saved, 'ask', ...typing('document', '!')).state;
    const { events } = play(start, 'ask', ...actions);
    expect(events).toContainEqual({ type: 'window-closed', windowId: 'w1', app: 'notepad', unsavedChanges: false });
  });
});
