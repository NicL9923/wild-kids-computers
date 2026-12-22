import { describe, expect, it } from 'vitest';
import { createToyClipboard } from '../../../app/inputGuards.ts';
import { buildDesktop, note, pathId } from './build.ts';
import { reduceAll, type DesktopAction, type DesktopEnv } from './desktop.ts';
import { getNode, nodeAtPath } from './fileSystem.ts';
import { findWindow, type DesktopState, type NotepadState } from './state.ts';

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
