import { isBandAtLeast } from '../../../../core/bands.ts';
import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import type { DesktopEvent } from '../../model/events.ts';
import { emptyTune, isEmptyTune, type Tune } from '../../model/apps/tune.ts';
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

function foldJobText(value: string): string {
  return value
    .trim()
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

function sameNameLoose(a: string, b: string): boolean {
  return foldJobText(a) === foldJobText(b);
}

function findSavedNote(state: DesktopState, names: readonly string[]): Extract<FsNode, { kind: 'note' }> | undefined {
  return Object.values(state.fs.nodes).find(
    (node): node is Extract<FsNode, { kind: 'note' }> =>
      node.kind === 'note' && names.some((name) => sameNameLoose(node.name, name)) && !isTrashed(state.fs, node.id),
  );
}

function findNamedFile(state: DesktopState, names: readonly string[]): FsNode | undefined {
  return Object.values(state.fs.nodes).find((n) => names.some((name) => sameNameLoose(n.name, name)));
}

function isAnyInTrash(state: DesktopState, names: readonly string[]): boolean {
  return names.some((name) => isInTrash(state, name));
}

function hasAnyFile(state: DesktopState, names: readonly string[]): boolean {
  return names.some((name) => fileExists(state, name));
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

function hasPlayingTune(state: DesktopState, events: readonly DesktopEvent[], names: readonly string[]): boolean {
  const node =
    names.map((name) => nodeAtPath(state.fs, name)).find((found) => found !== undefined) ??
    Object.values(state.fs.nodes).find((n) => n.kind === 'tune' && names.some((name) => sameNameLoose(n.name, name)));
  if (node === undefined) return false;
  const open = state.windows.find((window) => window.app.kind === 'music-box' && window.app.fileId === node.id);
  if (open === undefined) return false;
  return (
    (open.app.kind === 'music-box' && open.app.playing) ||
    hasEvent(events, 'playback-changed', (event) => event.windowId === open.id && event.playing)
  );
}

function isExactAnswer(text: string, expected: string, labelPrefixes: readonly string[] = []): boolean {
  let body = text.trim();
  for (const prefix of labelPrefixes) {
    const colon = body.indexOf(':');
    if (colon < 0) continue;
    if (sameNameLoose(body.slice(0, colon), prefix)) {
      body = body.slice(colon + 1).trim();
      break;
    }
  }
  return body === expected;
}

function hasAddedNote(current: Tune, initial: Tune): boolean {
  return current.steps.some((step, stepIndex) =>
    step.some((on, noteIndex) => on && initial.steps[stepIndex]?.[noteIndex] !== true),
  );
}

function hintAppIcon(
  app: 'notepad' | 'picture-viewer' | 'file-explorer' | 'music-box' | 'calculator' | 'settings',
): HighlightTarget {
  return { kind: 'launch-app', app };
}

export function jobSteps(level: ToyComputerJobsLevel): LessonStep[] {
  const { job, band, sumVariant, startingFolderIds, copyNodeId } = level;
  let openedTarget = false;
  const baselineByFileId = new Map<string, Tune>(
    Object.values(level.desktop.fs.nodes).flatMap((node) =>
      node.kind === 'tune' ? [[node.id, node.tune] as const] : [],
    ),
  );
  const windowSourceBaseline = new Map<string, Tune>(
    level.desktop.windows.flatMap((window) =>
      window.app.kind === 'music-box'
        ? [
            [
              window.id,
              window.app.fileId === null ? emptyTune() : (baselineByFileId.get(window.app.fileId) ?? emptyTune()),
            ] as const,
          ]
        : [],
    ),
  );
  const startingSunflowerId = Object.values(level.desktop.fs.nodes).find(
    (node) =>
      node.kind === 'picture' &&
      (sameName(node.name, 'Sunflower') || sameNameLoose(node.name, 'Girasol')) &&
      isTrashed(level.desktop.fs, node.id),
  )?.id;

  switch (job) {
    case 'add-to-note':
      return [
        {
          instruction: addPrompt(sumVariant.answer),
          hintInstruction: strings.hintAddToNote,
          done: (state) => {
            const note = findSavedNote(state, ['Total']);
            return note !== undefined && isExactAnswer(note.text, sumVariant.answer);
          },
          hint: () => ({ kind: 'launcher' }),
        },
      ];
    case 'find-frog-song':
      return [
        {
          instruction: strings.findFrogSong,
          hintInstruction: strings.hintFindFrogSong,
          done: (state, events) => hasPlayingTune(state, events, ['Frog song', 'Canto de rana']),
          possible: (state) =>
            hasAnyFile(state, ['Frog song', 'Canto de rana']) || isAnyInTrash(state, ['Frog song', 'Canto de rana']),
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
      const originalName = targetId === undefined ? '' : (getNode(level.desktop.fs, targetId)?.name ?? '');
      const checkOpened = (state: DesktopState, events: readonly DesktopEvent[]) => {
        if (targetId === undefined) return false;
        if (
          hasEvent(events, 'file-opened', (event) => event.nodeId === targetId) ||
          state.windows.some((window) => window.app.kind === 'picture-viewer' && window.app.fileId === targetId)
        ) {
          openedTarget = true;
        }
        return openedTarget;
      };
      if (isBandAtLeast(band, 'band-9-12')) {
        return [
          {
            instruction: strings.myPictureGo912,
            hintInstruction: strings.hintMyPictureGo,
            done: (state, events) => {
              if (targetId === undefined) return false;
              const opened = checkOpened(state, events);
              const node = getNode(state.fs, targetId);
              if (!opened || node?.kind !== 'picture' || isTrashed(state.fs, node.id)) return false;
              const renamed = !sameNameLoose(node.name, originalName);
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
          done: (state, events) => {
            if (targetId === undefined) return false;
            const opened = checkOpened(state, events);
            const node = getNode(state.fs, targetId);
            return (
              opened &&
              node?.kind === 'picture' &&
              !isTrashed(state.fs, node.id) &&
              !sameNameLoose(node.name, originalName)
            );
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
            const note = findSavedNote(state, ['Animals', 'Animales']);
            if (note === undefined) return false;
            const text = foldJobText(note.text);
            const englishPair = /\bfox\b/.test(text) && /\bowl\b/.test(text);
            const spanishPair = /\bzorro\b/.test(text) && /\bbuho\b/.test(text);
            return englishPair || spanishPair;
          },
          hint: () => hintAppIcon('notepad'),
        },
      ];
    case 'copy-note-to-note':
      return [
        {
          instruction: strings.copyNoteToNote,
          hintInstruction: strings.hintCopyNoteToNote,
          done: (state) =>
            noteContains(state, 'lantern', { file: 'Notes/Answer' }) ||
            noteContains(state, 'linterna', { file: 'Notes/Respuesta' }),
          possible: (state) =>
            (hasAnyFile(state, ['Clue', 'Pista']) && hasAnyFile(state, ['Answer', 'Respuesta'])) ||
            findNamedFile(state, ['Clue', 'Pista']) !== undefined,
          hint: () => hintAppIcon('file-explorer'),
        },
      ];
    case 'restore-missing-pic':
      return [
        {
          instruction: strings.restoreMissingPic,
          hintInstruction: strings.hintRestoreMissingPic,
          done: (state) => {
            if (startingSunflowerId === undefined) return false;
            const node = getNode(state.fs, startingSunflowerId);
            return (
              node?.kind === 'picture' &&
              !isTrashed(state.fs, startingSunflowerId) &&
              state.windows.some(
                (window) => window.app.kind === 'picture-viewer' && window.app.fileId === startingSunflowerId,
              )
            );
          },
          hint: () => ({ kind: 'launcher' }),
        },
      ];
    case 'trash-old-note':
      return [
        {
          instruction: strings.trashOldNote,
          hintInstruction: strings.hintTrashOldNote,
          done: (state) =>
            isAnyInTrash(state, ['Old note', 'Nota vieja']) &&
            (windowWithFile(state, 'Notes/New note') !== undefined ||
              windowWithFile(state, 'Notes/Nota nueva') !== undefined),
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
          done: (state, events) => {
            for (const event of events) {
              if (event.type === 'window-opened' && event.app === 'music-box') {
                windowSourceBaseline.set(event.windowId, emptyTune());
              } else if (event.type === 'file-opened') {
                const node = getNode(state.fs, event.nodeId);
                if (node?.kind === 'tune') {
                  windowSourceBaseline.set(event.windowId, baselineByFileId.get(event.nodeId) ?? emptyTune());
                }
              } else if (event.type === 'file-saved' && event.kind === 'tune') {
                // Each open window keeps the tune it started from, and every save records that window's starting tune as the file's baseline.
                const sourceBaseline = windowSourceBaseline.get(event.windowId) ?? emptyTune();
                baselineByFileId.set(event.nodeId, sourceBaseline);
                windowSourceBaseline.set(event.windowId, sourceBaseline);
              } else if (event.type === 'window-closed') {
                windowSourceBaseline.delete(event.windowId);
              }
            }
            return state.windows.some((window) => {
              if (window.app.kind !== 'music-box' || isEmptyTune(window.app.tune)) return false;
              const isPlaying =
                window.app.playing ||
                hasEvent(events, 'playback-changed', (event) => event.windowId === window.id && event.playing);
              if (!isPlaying) return false;
              const baseline =
                windowSourceBaseline.get(window.id) ??
                (window.app.fileId === null ? emptyTune() : (baselineByFileId.get(window.app.fileId) ?? emptyTune()));
              return hasAddedNote(window.app.tune, baseline);
            });
          },
          hint: () => hintAppIcon('music-box'),
        },
      ];
    case 'multiply-to-scores':
      return [
        {
          instruction: multiplyPrompt(sumVariant.answer),
          hintInstruction: strings.hintMultiplyToScores,
          done: (state) => {
            const note = findSavedNote(state, ['Seeds', 'Semillas']);
            return note !== undefined && isExactAnswer(note.text, sumVariant.answer, ['Seeds', 'Semillas']);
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
            const harborNode =
              (isInFolder(state, 'Harbor', 'Pictures') ? nodeAtPath(state.fs, 'Pictures/Harbor') : undefined) ??
              (isInFolder(state, 'Puerto', 'Pictures') ? nodeAtPath(state.fs, 'Pictures/Puerto') : undefined);
            return harborNode?.kind === 'picture' && harborNode.pictureId === 'sailboat';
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
