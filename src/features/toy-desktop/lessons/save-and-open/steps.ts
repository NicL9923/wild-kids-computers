import type { HighlightTarget } from '../../desktop/parts.ts';
import { isTrashed } from '../../model/fileSystem.ts';
import { hasEvent, windowsOf } from '../../model/goals.ts';
import type { DesktopState, NotepadState } from '../../model/state.ts';
import { appIconHint, bringForward, DIALOG_CANCEL, windowBlock } from '../harness/hints.ts';
import type { LessonStep } from '../harness/lesson.ts';
import type { SaveOpenLevel } from './level.ts';
import { strings } from './strings.ts';

function notepads(state: DesktopState): { id: string; app: NotepadState }[] {
  return windowsOf(state, 'notepad').flatMap((window) =>
    window.app.kind === 'notepad' ? [{ id: window.id, app: window.app }] : [],
  );
}

/**
 * Four steps: open the save dialog, name the note and save it (in the Notes folder at higher
 * difficulty), close the notepad, and open the note again.
 */
export function saveOpenSteps(level: SaveOpenLevel, touch = false): LessonStep[] {
  const start = level.desktop.fs.nodes;
  const { folderId, goalOnly } = level;

  /**
   * The child's notes: notes saved during the round, or notes whose text changed, as when the
   * child chose to save over one. Neither depends on the name the child typed. With `asked`,
   * only the ones in the folder the round asks for.
   */
  const yours = (state: DesktopState, asked = false): string[] =>
    Object.values(state.fs.nodes).flatMap((node) => {
      if (node.kind !== 'note' || isTrashed(state.fs, node.id)) return [];
      const before = start[node.id];
      const changed = before === undefined || (before.kind === 'note' && before.text !== node.text);
      return changed && (!asked || folderId === null || node.parentId === folderId) ? [node.id] : [];
    });
  const isYours = (state: DesktopState, nodeId: string | null) => nodeId !== null && yours(state).includes(nodeId);

  /** The File menu of the front notepad, after whatever keeps it out of reach. */
  const fileMenu = (state: DesktopState): HighlightTarget => {
    const window = notepads(state).at(-1);
    const first = window === undefined ? null : bringForward(state, level.parts, window.id);
    return first ?? { kind: 'menu', menu: 'file' };
  };
  // Closing the notepad, or File then New, throws an unsaved note away for good. Text the child
  // only erased can still be typed again or undone.
  const stillHasNote = (state: DesktopState) =>
    yours(state, true).length > 0 ||
    notepads(state).some(({ app }) => app.editor.text.trim() !== '' || app.editor.undo.length > 0);

  const savePlace = (state: DesktopState): HighlightTarget => {
    const dialog = notepads(state).find(({ app }) => app.dialog?.mode === 'save-as')?.app.dialog;
    if (dialog === undefined || dialog === null) return fileMenu(state);
    if (folderId !== null && dialog.folderId !== folderId) {
      const target = state.fs.nodes[folderId];
      if (target?.parentId === dialog.folderId) return { kind: 'key', key: `item:${folderId}` };
      return { kind: 'key', key: 'dialog:home' };
    }
    return { kind: 'key', key: 'dialog:confirm' };
  };

  const findPlace = (state: DesktopState): HighlightTarget | null => {
    const open = notepads(state);
    if (open.length === 0) return appIconHint(state, level.parts, 'notepad');
    const dialog = open.find(({ app }) => app.dialog?.mode === 'open')?.app.dialog;
    if (dialog === undefined || dialog === null) return fileMenu(state);
    if (isYours(state, dialog.selectedId)) return { kind: 'key', key: 'dialog:confirm' };
    const note = yours(state)
      .map((id) => state.fs.nodes[id])
      .find((node) => node !== undefined);
    if (note === undefined) return DIALOG_CANCEL;
    if (note.parentId === dialog.folderId) return { kind: 'key', key: `item:${note.id}` };
    const parent = note.parentId === null ? undefined : state.fs.nodes[note.parentId];
    if (parent !== undefined && parent.parentId === dialog.folderId) {
      return { kind: 'key', key: `item:${parent.id}` };
    }
    return { kind: 'key', key: 'dialog:home' };
  };

  const ordered: LessonStep[] = [
    {
      instruction: touch ? strings.saveTouch : strings.save,
      done: (state) =>
        yours(state, true).length > 0 || notepads(state).some(({ app }) => app.dialog?.mode === 'save-as'),
      possible: stillHasNote,
      hint: fileMenu,
    },
    {
      instruction:
        folderId === null
          ? touch
            ? strings.nameTouch
            : strings.name
          : touch
            ? strings.nameInNotesTouch
            : strings.nameInNotes,
      done: (state) => yours(state, true).length > 0,
      // Saved, but in another folder than the one asked for.
      wrong: ({ events }) => hasEvent(events, 'file-saved'),
      possible: stillHasNote,
      hint: savePlace,
    },
    {
      instruction: touch ? strings.closeTouch : strings.close,
      done: (state) => notepads(state).length === 0,
      hint: (state) => {
        const window = notepads(state).at(-1);
        if (window === undefined) return null;
        return (
          windowBlock(state, level.parts, window.id) ?? {
            kind: 'window-control',
            windowId: window.id,
            control: 'close',
          }
        );
      },
    },
    {
      instruction: touch ? strings.reopenTouch : strings.reopen,
      done: (state) => notepads(state).some(({ app }) => isYours(state, app.fileId)),
      wrong: ({ state, events }) => hasEvent(events, 'file-opened', (event) => !isYours(state, event.nodeId)),
      hint: findPlace,
    },
  ];
  if (!goalOnly) return ordered;
  return ordered.map((step, index) => ({
    ...step,
    instruction: index === 0 ? strings.goalInNotes : undefined,
    hintInstruction: step.instruction,
  }));
}
