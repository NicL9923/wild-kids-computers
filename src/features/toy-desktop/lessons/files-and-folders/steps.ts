import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import type { HighlightTarget } from '../../desktop/parts.ts';
import { displayNodeLabel, HOME_ID, isTrashed, TRASH_ID } from '../../model/fileSystem.ts';
import { hasEvent, windowsOf } from '../../model/goals.ts';
import type { DesktopState, FileExplorerState } from '../../model/state.ts';
import { explorerShows, pointToward } from '../harness/explorerGoals.ts';
import { appIconHint, windowBlock } from '../harness/hints.ts';
import type { LessonStep } from '../harness/lesson.ts';
import type { LessonFileKind } from '../harness/lessonFiles.ts';
import type { FilesFoldersLevel } from './level.ts';
import { strings } from './strings.ts';

const MOVE_MOUSE: Readonly<Record<LessonFileKind, SpokenHandle>> = {
  picture: strings.movePicture,
  tune: strings.moveTune,
  note: strings.moveNote,
};

const MOVE_TOUCH: Readonly<Record<LessonFileKind, SpokenHandle>> = {
  picture: strings.movePictureTouch,
  tune: strings.moveTuneTouch,
  note: strings.moveNoteTouch,
};

const DRAG: Readonly<Record<LessonFileKind, SpokenHandle>> = {
  picture: strings.dragPicture,
  tune: strings.dragTune,
  note: strings.dragNote,
};

const OPEN: Readonly<Record<LessonFileKind, SpokenHandle>> = {
  picture: strings.openPictures,
  tune: strings.openMusic,
  note: strings.openNotes,
};

const GOAL: Readonly<Record<LessonFileKind, SpokenHandle>> = {
  picture: strings.goalPicture,
  tune: strings.goalTune,
  note: strings.goalNote,
};

/**
 * Up to five steps, each with its own instruction: go home if the explorer starts elsewhere, move
 * the file into its folder, open that folder, make a new folder, and name it.
 */
export function filesFoldersSteps(level: FilesFoldersLevel, touch = false): LessonStep[] {
  const { kind, fileId, folderId, startFolderId, dragPrompt, goalOnly, parts } = level;
  const startIds = new Set(Object.keys(level.desktop.fs.nodes));
  const isNew = (nodeId: string) => !startIds.has(nodeId);
  // The folder the instruction names must stay where the child can see it, under the name the
  // child heard. Moved, renamed, or trashed, the step starts over with it back.
  const folderInPlace = (state: DesktopState) => {
    const now = state.fs.nodes[folderId];
    const then = level.desktop.fs.nodes[folderId];
    if (now === undefined || then === undefined) return false;
    return (
      now.parentId === then.parentId &&
      now.name === then.name &&
      displayNodeLabel(state.fs, now) === displayNodeLabel(level.desktop.fs, then)
    );
  };
  const newFolders = (state: DesktopState) =>
    Object.keys(state.fs.nodes).filter((nodeId) => isNew(nodeId) && !isTrashed(state.fs, nodeId));

  /**
   * With no explorer open, its icon. With a name box open, the box, which other controls wait
   * for. Otherwise whatever is in the explorer's way, and then `point`.
   */
  const inExplorer = (state: DesktopState, point: (explorer: FileExplorerState) => HighlightTarget) => {
    const window = windowsOf(state, 'file-explorer').at(-1);
    if (window === undefined || window.app.kind !== 'file-explorer') {
      return appIconHint(state, parts, 'file-explorer');
    }
    const blocked = windowBlock(state, parts, window.id);
    if (blocked !== null) return blocked;
    return window.app.rename === null ? point(window.app) : ({ kind: 'key', key: 'rename' } as const);
  };

  const goHome: LessonStep = {
    instruction: touch ? strings.goHomeTouch : strings.goHome,
    done: (state) => explorerShows(state, HOME_ID),
    wrong: ({ events }) => hasEvent(events, 'folder-opened', (event) => event.folderId !== HOME_ID),
    hint: (state) => inExplorer(state, () => ({ kind: 'key', key: `place:${HOME_ID}` })),
  };
  const move: LessonStep = {
    instruction: dragPrompt ? DRAG[kind] : (touch ? MOVE_TOUCH : MOVE_MOUSE)[kind],
    done: (state) => state.fs.nodes[fileId]?.parentId === folderId,
    possible: (state) => folderInPlace(state) && !isTrashed(state.fs, fileId),
    // Moving something else, or opening the file instead of picking it up, is another try.
    wrong: ({ events }) =>
      hasEvent(events, 'node-moved') || hasEvent(events, 'node-trashed') || hasEvent(events, 'file-opened'),
    hint: (state) =>
      inExplorer(state, () => pointToward(state, `move:${fileId}`, state.fs.nodes[fileId]?.parentId ?? HOME_ID)),
  };
  const open: LessonStep = {
    instruction: OPEN[kind],
    done: (state) => explorerShows(state, folderId),
    possible: folderInPlace,
    wrong: ({ events }) => hasEvent(events, 'folder-opened', (event) => event.folderId !== HOME_ID),
    hint: (state) => inExplorer(state, () => pointToward(state, `item:${folderId}`, HOME_ID)),
  };
  const make: LessonStep = {
    instruction: touch ? strings.newFolderTouch : strings.newFolder,
    done: (_state, events) => hasEvent(events, 'folder-created'),
    hint: (state) =>
      inExplorer(state, (explorer) =>
        explorer.folderId === TRASH_ID
          ? { kind: 'key', key: `place:${HOME_ID}` }
          : { kind: 'command', command: 'new-folder' },
      ),
  };
  const name: LessonStep = {
    instruction: strings.nameFolder,
    // Keeping the ready-made name is naming it too.
    done: (_state, events) =>
      hasEvent(events, 'node-renamed', (event) => isNew(event.nodeId)) ||
      hasEvent(events, 'name-kept', (event) => isNew(event.nodeId)),
    // Renaming a folder that was there before is not naming the new one.
    wrong: ({ events }) => hasEvent(events, 'node-renamed', (event) => !isNew(event.nodeId)),
    possible: (state) => newFolders(state).length > 0,
    hint: (state) =>
      inExplorer(state, (explorer) => {
        const [made = ''] = newFolders(state);
        if (explorer.selectedId === made) return { kind: 'command', command: 'rename' };
        return pointToward(state, `item:${made}`, state.fs.nodes[made]?.parentId ?? HOME_ID);
      }),
  };
  const ordered: LessonStep[] = startFolderId === null ? [move, open, make, name] : [goHome, move, open, make, name];
  if (!goalOnly) return ordered;
  return ordered.map((step, index) => ({
    ...step,
    instruction: index === 0 ? GOAL[kind] : undefined,
    hintInstruction: step.instruction,
  }));
}
