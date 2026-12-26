import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';
import { getActiveLocale } from '../../../../core/strings/defineStrings.ts';
import { buildDesktop, picture, type TreeSpec } from '../../model/build.ts';
import { nodeAtPath } from '../../model/fileSystem.ts';
import { LESSON_DESKTOP_SIZE, type LessonLevel } from '../harness/lesson.ts';

const FILE_OPTIONS = [
  { name: 'Fox', esName: 'Zorro', pictureId: 'fox' },
  { name: 'Owl', esName: 'Búho', pictureId: 'owl' },
  { name: 'Boat', esName: 'Barco', pictureId: 'sailboat' },
  { name: 'Sunflower', esName: 'Girasol', pictureId: 'sunflower' },
  { name: 'Rainbow', esName: 'Arcoíris', pictureId: 'rainbow' },
  { name: 'Tractor', esName: 'Tractor', pictureId: 'tractor' },
] as const;

export type FileOptionName = (typeof FILE_OPTIONS)[number]['name'];

export interface OneClickOrTwoLevel extends LessonLevel {
  readonly target: FileOptionName;
  /** The node id of `target` on the starting desktop. */
  readonly targetId: string;
  readonly files: readonly FileOptionName[];
}

/**
 * Opens a single Files window with a lesson-only `doubleClickToOpen` rule: one click picks a
 * file and two fast clicks open it (touch screens open with one tap).
 */
export function generateLevel(seed: number, difficulty: number, _band: Band): OneClickOrTwoLevel {
  const random = createRandom(seed);
  const es = getActiveLocale() === 'es';
  const nameOf = (item: (typeof FILE_OPTIONS)[number]) => (es ? item.esName : item.name);
  const count = Math.min(FILE_OPTIONS.length, Math.max(3, 2 + difficulty));
  const chosen = random.sample(FILE_OPTIONS, count);
  const target = random.pick(chosen);
  const files: TreeSpec = {};
  for (const item of chosen) {
    files[nameOf(item)] = picture(item.pictureId);
  }
  const desktop = buildDesktop({
    size: LESSON_DESKTOP_SIZE,
    files,
    windows: [{ app: 'file-explorer', at: { x: 80, y: 40 }, size: { width: 840, height: 520 } }],
  });
  const targetNode = nodeAtPath(desktop.fs, nameOf(target));
  if (targetNode === undefined) throw new Error(`missing target node ${nameOf(target)}`);
  return {
    target: target.name,
    targetId: targetNode.id,
    files: chosen.map((item) => item.name),
    parts: {
      icons: [],
      menuBar: false,
      taskStrip: false,
      launcher: [],
      windowControls: [],
      move: false,
      resize: false,
      systemSound: false,
      doubleClickToOpen: true,
      hiddenCommands: ['new-folder', 'rename', 'delete', 'restore', 'empty-trash'],
    },
    desktop,
  };
}
