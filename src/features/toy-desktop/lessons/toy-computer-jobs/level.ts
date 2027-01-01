import { createRandom } from '../../../../core/activityKit/random.ts';
import { isBandAtLeast, type Band } from '../../../../core/bands.ts';
import { getActiveLocale } from '../../../../core/strings/defineStrings.ts';
import { buildDesktop, note, picture, tune, type TreeSpec } from '../../model/build.ts';
import { nodeAtPath } from '../../model/fileSystem.ts';
import type { DesktopState } from '../../model/state.ts';
import { LESSON_DESKTOP_SIZE, type LessonLevel } from '../harness/lesson.ts';

export type JobId =
  | 'add-to-note'
  | 'find-frog-song'
  | 'folder-for-paintings'
  | 'my-picture-go'
  | 'save-animal-list'
  | 'copy-note-to-note'
  | 'restore-missing-pic'
  | 'trash-old-note'
  | 'quiet-and-pond'
  | 'write-and-play'
  | 'multiply-to-scores'
  | 'move-and-rename-boat';

interface SumVariant {
  readonly a: number;
  readonly b: number;
  readonly answer: string;
}

const ADD_VARIANTS: readonly SumVariant[] = [
  { a: 14, b: 27, answer: '41' },
  { a: 18, b: 25, answer: '43' },
  { a: 16, b: 29, answer: '45' },
];

const MULTIPLY_VARIANTS: readonly SumVariant[] = [
  { a: 6, b: 7, answer: '42' },
  { a: 8, b: 4, answer: '32' },
  { a: 9, b: 3, answer: '27' },
];

export const JOB_ORDER: readonly JobId[] = [
  'add-to-note',
  'find-frog-song',
  'folder-for-paintings',
  'my-picture-go',
  'save-animal-list',
  'copy-note-to-note',
  'restore-missing-pic',
  'trash-old-note',
  'quiet-and-pond',
  'write-and-play',
  'multiply-to-scores',
  'move-and-rename-boat',
];

const BAND_6_8_JOBS: readonly JobId[] = [
  'add-to-note',
  'find-frog-song',
  'folder-for-paintings',
  'my-picture-go',
  'save-animal-list',
  'copy-note-to-note',
  'restore-missing-pic',
  'trash-old-note',
  'quiet-and-pond',
  'write-and-play',
];

const MY_PAINTING_PATH = 'Paintings/My painting';

export interface ToyComputerJobsLevel extends LessonLevel {
  readonly job: JobId;
  readonly band: Band;
  /** Number pair answer for math-plus-note jobs. */
  readonly sumVariant: SumVariant;
  /** The starting folder ids, so "make a new folder" accepts any name the child chooses. */
  readonly startingFolderIds: readonly string[];
  /** Node id of the copied painting for SH-A2. */
  readonly copyNodeId?: string;
}

function folderIdsOf(state: DesktopState): string[] {
  return Object.values(state.fs.nodes)
    .filter((node) => node.kind === 'folder')
    .map((node) => node.id);
}

/**
 * Replaces the bundled picture inside `Paintings/My painting` with a copy of the child's newest
 * gallery painting. The lesson keeps this strictly in memory so no real painting can ever be
 * renamed, moved, or lost.
 */
export function withGalleryPictureCopy(state: DesktopState, nodeId: string, pictureId: string): DesktopState {
  const existing = state.fs.nodes[nodeId];
  if (existing?.kind !== 'picture') return state;
  return {
    ...state,
    fs: {
      ...state.fs,
      nodes: {
        ...state.fs.nodes,
        [nodeId]: { ...existing, pictureId },
      },
    },
  };
}

function desktopForJob(job: JobId): DesktopState {
  const es = getActiveLocale() === 'es';
  const pictures: TreeSpec = es
    ? { Zorro: picture('fox'), Arcoíris: picture('rainbow') }
    : { Fox: picture('fox'), Rainbow: picture('rainbow') };
  const baseFiles: TreeSpec = es
    ? {
        Notes: {
          'Nota vieja': note('lista vieja'),
          'Nota nueva': note('lista de hoy'),
        },
        Pictures: pictures,
        Music: {
          'Canto de rana': tune([
            [0, 1],
            [2, 3],
            [4, 2],
          ]),
          Gotitas: tune([
            [0, 4],
            [3, 1],
          ]),
        },
      }
    : {
        Notes: {
          'Old note': note('old list'),
          'New note': note('today list'),
        },
        Pictures: pictures,
        Music: {
          'Frog song': tune([
            [0, 1],
            [2, 3],
            [4, 2],
          ]),
          Raindrops: tune([
            [0, 4],
            [3, 1],
          ]),
        },
      };

  switch (job) {
    case 'add-to-note':
      return buildDesktop({
        size: LESSON_DESKTOP_SIZE,
        files: baseFiles,
      });
    case 'find-frog-song':
      return buildDesktop({
        size: LESSON_DESKTOP_SIZE,
        files: baseFiles,
      });
    case 'folder-for-paintings':
      return buildDesktop({
        size: LESSON_DESKTOP_SIZE,
        files: {
          ...baseFiles,
          [es ? 'Mariposa' : 'Butterfly']: picture('butterfly'),
        },
      });
    case 'my-picture-go':
      return buildDesktop({
        size: LESSON_DESKTOP_SIZE,
        files: {
          ...baseFiles,
          Paintings: {
            [es ? 'Mi pintura' : 'My painting']: picture('fox'),
          },
        },
      });
    case 'save-animal-list':
      return buildDesktop({
        size: LESSON_DESKTOP_SIZE,
        files: baseFiles,
      });
    case 'copy-note-to-note':
      return buildDesktop({
        size: LESSON_DESKTOP_SIZE,
        files: {
          Notes: es
            ? {
                Pista: note('linterna'),
                Respuesta: note(''),
              }
            : {
                Clue: note('lantern'),
                Answer: note(''),
              },
          Pictures: pictures,
        },
      });
    case 'restore-missing-pic':
      return buildDesktop({
        size: LESSON_DESKTOP_SIZE,
        files: baseFiles,
        trash: {
          [es ? 'Girasol' : 'Sunflower']: { from: 'Pictures', item: picture('sunflower') },
        },
      });
    case 'trash-old-note':
      return buildDesktop({
        size: LESSON_DESKTOP_SIZE,
        files: baseFiles,
      });
    case 'quiet-and-pond':
      return buildDesktop({
        size: LESSON_DESKTOP_SIZE,
        files: baseFiles,
        system: { volume: 70, muted: false },
        settings: { wallpaper: 'meadow' },
      });
    case 'write-and-play':
      return buildDesktop({
        size: LESSON_DESKTOP_SIZE,
        files: baseFiles,
      });
    case 'multiply-to-scores':
      return buildDesktop({
        size: LESSON_DESKTOP_SIZE,
        files: {
          ...baseFiles,
          Notes: es
            ? {
                Semillas: note('Semillas: '),
              }
            : {
                Seeds: note('Seeds: '),
              },
        },
      });
    case 'move-and-rename-boat':
      return buildDesktop({
        size: LESSON_DESKTOP_SIZE,
        files: {
          ...baseFiles,
          [es ? 'Barco' : 'Boat']: picture('sailboat'),
        },
      });
    default:
      return job satisfies never;
  }
}

export function generateLevel(seed: number, difficulty: number, band: Band): ToyComputerJobsLevel {
  const random = createRandom(seed);
  const pool = isBandAtLeast(band, 'band-9-12') ? JOB_ORDER : BAND_6_8_JOBS;
  // Early difficulties offer the first jobs; higher difficulties sample across the whole bank.
  const limit = isBandAtLeast(band, 'band-9-12') ? pool.length : Math.min(pool.length, 4 + difficulty * 2);
  const job = random.pick(pool.slice(0, limit));
  const sumVariant = job === 'multiply-to-scores' ? random.pick(MULTIPLY_VARIANTS) : random.pick(ADD_VARIANTS);
  const desktop = desktopForJob(job);
  const copyPath = getActiveLocale() === 'es' ? 'Paintings/Mi pintura' : MY_PAINTING_PATH;
  const copyNode = job === 'my-picture-go' ? nodeAtPath(desktop.fs, copyPath) : undefined;
  return {
    job,
    band,
    sumVariant,
    startingFolderIds: folderIdsOf(desktop),
    ...(copyNode === undefined ? {} : { copyNodeId: copyNode.id }),
    parts: {
      hiddenCommands: ['empty-trash'],
    },
    desktop,
  };
}
