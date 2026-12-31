/**
 * Every toy desktop lesson that draws a desktop, ready to build a round of: the list the tests
 * over all lessons share. A test in deadEnds.test.ts fails when a lesson is missing here.
 */
import type { ActivityDefinition, RoundsActivityInput } from '../../../../core/activityKit/defineActivity.ts';
import { asContentBand, asLookBand, type Band } from '../../../../core/bands.ts';
import controlsActivity from '../controls/activity.ts';
import { controlSteps } from '../controls/steps.ts';
import copyPasteActivity from '../copy-and-paste/activity.ts';
import { copyPasteSteps } from '../copy-and-paste/steps.ts';
import filesFoldersActivity from '../files-and-folders/activity.ts';
import { filesFoldersSteps } from '../files-and-folders/steps.ts';
import findItActivity from '../find-it/activity.ts';
import { findItSteps } from '../find-it/steps.ts';
import { TARGETS } from '../find-it/targets.ts';
import fixItActivity from '../fix-it/activity.ts';
import { fixSteps } from '../fix-it/steps.ts';
import menusActivity from '../menus/activity.ts';
import { menuSteps } from '../menus/steps.ts';
import moveResizeActivity from '../move-and-resize/activity.ts';
import { moveResizeSteps } from '../move-and-resize/steps.ts';
import openCloseActivity from '../open-and-close/activity.ts';
import { openCloseSteps } from '../open-and-close/steps.ts';
import oneClickActivity from '../one-click-or-two/activity.ts';
import { oneClickSteps } from '../one-click-or-two/steps.ts';
import saveOpenActivity from '../save-and-open/activity.ts';
import { saveOpenSteps } from '../save-and-open/steps.ts';
import switchActivity from '../switch-windows/activity.ts';
import { switchSteps } from '../switch-windows/steps.ts';
import toyWebActivity from '../the-toy-web/activity.ts';
import { toyWebSteps } from '../the-toy-web/steps.ts';
import trashActivity from '../trash/activity.ts';
import { trashSteps } from '../trash/steps.ts';
import undoRedoActivity from '../undo-and-redo/activity.ts';
import { undoRedoSteps } from '../undo-and-redo/steps.ts';
import type { LessonLevel, LessonStep } from './lesson.ts';

/** One round of a lesson: its level, its steps, and the words its instructions say that a child can type. */
interface Round {
  readonly level: LessonLevel;
  readonly steps: readonly LessonStep[];
  readonly told: readonly string[];
}

interface LessonCase {
  readonly definition: RoundsActivityInput<unknown, never>;
  readonly round: (seed: number, difficulty: number, band: Band) => Round;
}

function lesson<L extends LessonLevel>(
  definition: ActivityDefinition<L, never>,
  steps: (level: L) => readonly LessonStep[],
  told: (level: L) => readonly string[] = () => [],
): LessonCase {
  if (definition.kind !== 'rounds') throw new Error(`${definition.id} is a toy desktop lesson, played in rounds`);
  return {
    definition,
    round: (seed, difficulty, band) => {
      const level = definition.generateLevel(seed, difficulty, asContentBand(band), asLookBand(band));
      return { level, steps: steps(level), told: told(level) };
    },
  };
}

export const LESSONS: readonly LessonCase[] = [
  lesson(openCloseActivity, openCloseSteps),
  lesson(moveResizeActivity, moveResizeSteps),
  lesson(switchActivity, switchSteps),
  lesson(menusActivity, menuSteps),
  lesson(filesFoldersActivity, filesFoldersSteps),
  lesson(oneClickActivity, (level) => oneClickSteps(level, false)),
  lesson(trashActivity, trashSteps),
  lesson(saveOpenActivity, saveOpenSteps),
  lesson(copyPasteActivity, (level) => copyPasteSteps(level, 'windows')),
  lesson(undoRedoActivity, (level) => undoRedoSteps(level, 'windows')),
  lesson(controlsActivity, controlSteps, (level) =>
    level.targets.flatMap((target) => (target.kind === 'text' ? [target.value] : [])),
  ),
  lesson(findItActivity, findItSteps, (level) => [TARGETS[level.target]?.name ?? '']),
  lesson(fixItActivity, fixSteps),
  lesson(toyWebActivity, toyWebSteps, (level) => [
    level.startPage,
    level.targetPage,
    ...(level.topicId === null ? [] : [level.topicId]),
  ]),
];

/** Toy desktop lessons that draw no desktop, so nothing in them can close, delete, or hide. */
export const NOT_A_DESKTOP = new Set([
  'parts-of-a-computer',
  'in-and-out',
  'wake-charge-sleep',
  'secrets-stay-secret',
  'pop-ups-and-tricks',
  'messages-and-strangers',
  'person-or-computer',
  'mine-yours-ask-first',
  'teach-the-sorter',
  'count-it-and-chart-it',
  'is-it-real',
  'toy-computer-jobs',
  'pause-and-choose',
  'how-a-message-travels',
]);

/** Each band's easiest and hardest difficulty, with a few seeds each. */
export function rounds(definition: LessonCase['definition'], seeds: readonly number[]) {
  return definition.bands.flatMap((band) => {
    const range = definition.difficulty[band];
    if (range === undefined) return [];
    return [...new Set([range.min, range.max])].flatMap((difficulty) =>
      seeds.map((seed) => ({ band, difficulty, seed })),
    );
  });
}
