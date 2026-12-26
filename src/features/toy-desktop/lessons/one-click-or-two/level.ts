import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';
import { buildDesktop, picture, type TreeSpec } from '../../model/build.ts';
import { nodeAtPath } from '../../model/fileSystem.ts';
import { LESSON_DESKTOP_SIZE, type LessonLevel } from '../harness/lesson.ts';

const FILE_OPTIONS = [
  { name: 'Fox', pictureId: 'fox' },
  { name: 'Owl', pictureId: 'owl' },
  { name: 'Boat', pictureId: 'sailboat' },
  { name: 'Sunflower', pictureId: 'sunflower' },
  { name: 'Rainbow', pictureId: 'rainbow' },
  { name: 'Tractor', pictureId: 'tractor' },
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
  const count = Math.min(FILE_OPTIONS.length, Math.max(3, 2 + difficulty));
  const chosen = random.sample(FILE_OPTIONS, count);
  const target = random.pick(chosen);
  const files: TreeSpec = {};
  for (const item of chosen) {
    files[item.name] = picture(item.pictureId);
  }
  const desktop = buildDesktop({
    size: LESSON_DESKTOP_SIZE,
    files,
    windows: [{ app: 'file-explorer', at: { x: 80, y: 40 }, size: { width: 840, height: 520 } }],
  });
  const targetNode = nodeAtPath(desktop.fs, target.name);
  if (targetNode === undefined) throw new Error(`missing target node ${target.name}`);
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
