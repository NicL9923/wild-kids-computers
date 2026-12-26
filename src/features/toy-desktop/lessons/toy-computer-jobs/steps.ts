import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import type { DesktopEvent } from '../../model/events.ts';
import { isEmptyTune } from '../../model/apps/tune.ts';
import { getNode, isTrashed, listFolder, nodeAtPath, type FsNode } from '../../model/fileSystem.ts';
import { fileExists, hasEvent, isInFolder, isInTrash, noteContains, windowWithFile } from '../../model/goals.ts';
import { sameName } from '../../model/names.ts';
import type { DesktopState } from '../../model/state.ts';
import type { HighlightTarget } from '../../desktop/parts.ts';
import type { LessonStep } from '../harness/lesson.ts';
import type { ToyComputerJobsLevel } from './level.ts';
import { strings } from './strings.ts';

function addPrompt(answer: string): SpokenHandle {
  if (answer === '43') return strings.add18And25;
  if (answer === '45') return strings.add16And29;
  return strings.add14And27;
}

function multiplyPrompt(answer: string): SpokenHandle {
  if (answer === '32') return strings.multiply8And4;
  if (answer === '27') return strings.multiply9And3;
  return strings.multiply6And7;
}

function findSavedNote(state: DesktopState, name: string): Extract<FsNode, { kind: 'note' }> | undefined {
  return Object.values(state.fs.nodes).find(
    (node): node is Extract<FsNode, { kind: 'note' }> =>
      node.kind === 'note' && sameName(node.name, name) && !isTrashed(state.fs, node.id),
  );
}

function hasNewFolderWithPicture(state: DesktopState, startingFolderIds: readonly string[]): boolean {
  const known = new Set(startingFolderIds);
  return Object.values(state.fs.nodes).some(
    (node) =>
      node.kind === 'folder' &&
      !known.has(node.id) &&
      !isTrashed(state.fs, node.id) &&
      listFolder(state.fs, node.id).some((child) => child.kind === 'picture'),
  );
}

function hasPlayingTune(state: DesktopState, events: readonly DesktopEvent[], name: string): boolean {
  const node =
    nodeAtPath(state.fs, name) ??
    Object.values(state.fs.nodes).find((n) => n.kind === 'tune' && sameName(n.name, name));
  if (node === undefined) return false;
  const open = state.windows.find((window) => window.app.kind === 'music-box' && window.app.fileId === node.id);
  if (open === undefined) return false;
  return (
    (open.app.kind === 'music-box' && open.app.playing) ||
    hasEvent(events, 'playback-changed', (event) => event.windowId === open.id && event.playing)
  );
}

function hintAppIcon(
  app: 'notepad' | 'picture-viewer' | 'file-explorer' | 'music-box' | 'calculator' | 'settings',
): HighlightTarget {
  return { kind: 'launch-app', app };
}

export function jobSteps(level: ToyComputerJobsLevel): LessonStep[] {
  const { job, band, sumVariant, startingFolderIds, copyNodeId } = level;

  switch (job) {
    case 'add-to-note':
      return [
        {
          instruction: addPrompt(sumVariant.answer),
          hintInstruction: strings.hintAddToNote,
          done: (state) => {
            const note = findSavedNote(state, 'Total');
            return note !== undefined && note.text.includes(sumVariant.answer);
          },
          hint: () => ({ kind: 'launcher' }),
        },
      ];
    case 'find-frog-song':
      return [
        {
          instruction: strings.findFrogSong,
          hintInstruction: strings.hintFindFrogSong,
          done: (state, events) => hasPlayingTune(state, events, 'Frog song'),
          possible: (state) => fileExists(state, 'Frog song') || isInTrash(state, 'Frog song'),
          hint: () => hintAppIcon('file-explorer'),
        },
      ];
    case 'folder-for-paintings':
      return [
        {
          instruction: strings.folderForPaintings,
          hintInstruction: strings.hintFolderForPaintings,
          done: (state) => hasNewFolderWithPicture(state, startingFolderIds),
          hint: () => hintAppIcon('file-explorer'),
        },
      ];
    case 'my-picture-go': {
      const targetId = copyNodeId;
      if (band === 'band-9-12') {
        return [
          {
            instruction: strings.myPictureGo912,
            hintInstruction: strings.hintMyPictureGo,
            done: (state) => {
              if (targetId === undefined) return false;
              const node = getNode(state.fs, targetId);
              if (node?.kind !== 'picture' || isTrashed(state.fs, node.id)) return false;
              const renamed = !sameName(node.name, 'My painting');
              const movedToNewFolder =
                node.parentId !== null &&
                !startingFolderIds.includes(node.parentId) &&
                getNode(state.fs, node.parentId)?.kind === 'folder';
              return renamed && movedToNewFolder;
            },
            hint: () => hintAppIcon('file-explorer'),
          },
        ];
      }
      return [
        {
          instruction: strings.myPictureGo68,
          hintInstruction: strings.hintMyPictureGo,
          done: (state) => {
            if (targetId === undefined) return false;
            const node = getNode(state.fs, targetId);
            return node?.kind === 'picture' && !isTrashed(state.fs, node.id) && !sameName(node.name, 'My painting');
          },
          hint: () => hintAppIcon('file-explorer'),
        },
      ];
    }
    case 'save-animal-list':
      return [
        {
          instruction: strings.saveAnimalList,
          hintInstruction: strings.hintSaveAnimalList,
          done: (state) => {
            const note = findSavedNote(state, 'Animals');
            if (note === undefined) return false;
            const text = note.text.toLocaleLowerCase('en');
            return text.includes('fox') && text.includes('owl');
          },
          hint: () => hintAppIcon('notepad'),
        },
      ];
    case 'copy-note-to-note':
      return [
        {
          instruction: strings.copyNoteToNote,
          hintInstruction: strings.hintCopyNoteToNote,
          done: (state) => noteContains(state, 'lantern', { file: 'Notes/Answer' }),
          possible: (state) => fileExists(state, 'Clue') && fileExists(state, 'Answer'),
          hint: () => hintAppIcon('file-explorer'),
        },
      ];
    case 'restore-missing-pic':
      return [
        {
          instruction: strings.restoreMissingPic,
          hintInstruction: strings.hintRestoreMissingPic,
          done: (state) =>
            !isInTrash(state, 'Sunflower') &&
            fileExists(state, 'Sunflower') &&
            state.windows.some((window) => {
              if (window.app.kind !== 'picture-viewer' || window.app.fileId === null) return false;
              const node = getNode(state.fs, window.app.fileId);
              return node !== undefined && sameName(node.name, 'Sunflower');
            }),
          hint: () => ({ kind: 'launcher' }),
        },
      ];
    case 'trash-old-note':
      return [
        {
          instruction: strings.trashOldNote,
          hintInstruction: strings.hintTrashOldNote,
          done: (state) => isInTrash(state, 'Old note') && windowWithFile(state, 'Notes/New note') !== undefined,
          hint: () => hintAppIcon('file-explorer'),
        },
      ];
    case 'quiet-and-pond':
      return [
        {
          instruction: strings.quietAndPond,
          hintInstruction: strings.hintQuietAndPond,
          done: (state) => (state.system.muted || state.system.volume === 0) && state.settings.wallpaper === 'pond',
          hint: () => ({ kind: 'key', key: 'system-sound' }),
        },
      ];
    case 'write-and-play':
      return [
        {
          instruction: strings.writeAndPlay,
          hintInstruction: strings.hintWriteAndPlay,
          done: (state, events) =>
            state.windows.some(
              (window) =>
                window.app.kind === 'music-box' &&
                !isEmptyTune(window.app.tune) &&
                (window.app.playing ||
                  hasEvent(events, 'playback-changed', (event) => event.windowId === window.id && event.playing)),
            ),
          hint: () => hintAppIcon('music-box'),
        },
      ];
    case 'multiply-to-scores':
      return [
        {
          instruction: multiplyPrompt(sumVariant.answer),
          hintInstruction: strings.hintMultiplyToScores,
          done: (state) => {
            const note = findSavedNote(state, 'Seeds');
            return note !== undefined && note.text.includes(sumVariant.answer);
          },
          hint: () => hintAppIcon('calculator'),
        },
      ];
    case 'move-and-rename-boat':
      return [
        {
          instruction: strings.moveAndRenameBoat,
          hintInstruction: strings.hintMoveAndRenameBoat,
          done: (state) => {
            if (!isInFolder(state, 'Harbor', 'Pictures')) return false;
            const node = nodeAtPath(state.fs, 'Pictures/Harbor');
            return node?.kind === 'picture' && node.pictureId === 'sailboat';
          },
          possible: (state) =>
            Object.values(state.fs.nodes).some(
              (node) => node.kind === 'picture' && node.pictureId === 'sailboat' && !isTrashed(state.fs, node.id),
            ),
          hint: () => hintAppIcon('file-explorer'),
        },
      ];
    default:
      return job satisfies never;
  }
}
