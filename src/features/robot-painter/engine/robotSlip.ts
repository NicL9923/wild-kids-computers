import {
  SLIP_CHARACTERS,
  type FindTheSlipPuzzle,
  type SlipCharacterId,
} from '../../../core/activityKit/deeper/findTheSlip.ts';
import { createRandom } from '../../../core/activityKit/random.ts';
import { canonicalDrawing } from './drawing.ts';
import type { Segment } from './geometry.ts';
import { runProgram, type World } from './interpreter.ts';
import { MOVE_DIRECTIONS, type MoveDirection } from './program.ts';
import { buildProgram } from './validate.ts';

/**
 * Pure generator for "Find the slip" in coding (Robot painter): a friendly character wrote a
 * four-step arrow plan to draw a target shape, with one directional slip. Every wrong fix choice
 * is verified via `runProgram` to draw a different picture from the target, so no wrong choice is
 * ever true.
 */

export const ROBOT_SLIP_WORLD: World = {
  canvas: { width: 5, height: 5 },
  start: { x: 2, y: 2, heading: 0, penDown: true, color: 'blue' },
};

interface RobotSlipStepMeta {
  readonly index: number;
  readonly shown: MoveDirection;
  readonly fixed: MoveDirection;
}

interface RobotSlipFixMeta {
  readonly direction: MoveDirection;
}

export interface RobotSlipChallenge {
  readonly targetSegments: readonly Segment[];
  readonly slippedSegments: readonly Segment[];
  readonly puzzle: FindTheSlipPuzzle<RobotSlipStepMeta, RobotSlipFixMeta>;
}

const VALID_PLANS: readonly (readonly MoveDirection[])[] = [
  ['up', 'right', 'right', 'down'],
  ['right', 'up', 'left', 'up'],
  ['down', 'right', 'up', 'up'],
  ['left', 'up', 'right', 'right'],
  ['up', 'left', 'down', 'left'],
  ['right', 'down', 'left', 'down'],
  ['down', 'left', 'up', 'up'],
  ['left', 'down', 'right', 'right'],
  ['up', 'right', 'down', 'right'],
  ['down', 'right', 'right', 'up'],
];

function drawingFor(steps: readonly MoveDirection[]): {
  readonly segments: readonly Segment[];
  readonly key: string;
  readonly bumped: boolean;
} {
  const result = runProgram(buildProgram(steps.map((direction) => ({ kind: 'move', direction }))), ROBOT_SLIP_WORLD);
  const segments = canonicalDrawing(result.segments);
  return { segments, key: JSON.stringify(segments), bumped: result.bumps.length > 0 };
}

/** Pure: builds a solvable coding Find-the-slip challenge where only the right fix draws the target. */
export function generateRobotSlip(seed: number): RobotSlipChallenge {
  const random = createRandom(seed);
  const character: SlipCharacterId = random.pick(SLIP_CHARACTERS);
  const plan = random.pick(VALID_PLANS);
  const target = drawingFor(plan);

  const slipIndex = random.int(0, plan.length - 1);
  const correctDir = plan[slipIndex] ?? 'up';
  const otherDirs = MOVE_DIRECTIONS.filter((dir) => {
    if (dir === correctDir) return false;
    const candidate = plan.map((step, i) => (i === slipIndex ? dir : step));
    return drawingFor(candidate).key !== target.key;
  });

  const cleanWrong = otherDirs.filter((dir) => {
    const candidate = plan.map((step, i) => (i === slipIndex ? dir : step));
    return !drawingFor(candidate).bumped;
  });
  const shuffledClean = random.shuffle(cleanWrong);
  const shuffledAll = random.shuffle(otherDirs);
  const slipDir = shuffledClean[0] ?? shuffledAll[0] ?? (correctDir === 'up' ? 'down' : 'up');
  const distractorDirs = shuffledAll.filter((dir) => dir !== slipDir).slice(0, 2);

  const slippedPlan = plan.map((dir, index) => (index === slipIndex ? slipDir : dir));
  const slipped = drawingFor(slippedPlan);

  const steps = plan.map((dir, index) => ({
    id: `step-${String(index)}`,
    meta: {
      index,
      shown: index === slipIndex ? slipDir : dir,
      fixed: dir,
    },
  }));
  const fixDirs = random.shuffle([correctDir, ...distractorDirs]);

  return {
    targetSegments: target.segments,
    slippedSegments: slipped.segments,
    puzzle: {
      character,
      steps,
      slipStepId: `step-${String(slipIndex)}`,
      fixes: fixDirs.map((direction) => ({ id: direction, meta: { direction } })),
      correctFixId: correctDir,
    },
  };
}
