import type { Band } from '../../../../core/bands.ts';
import { createRandom, type Random } from '../../../../core/activityKit/random.ts';
import {
  COMPARE_ANSWER,
  COMPARISONS,
  CYCLES,
  type CompareId,
  type CompareKey,
  type CycleId,
  type StageDef,
} from './cycles.ts';

/**
 * Life cycles:
 * - Ages 3 to 5 (levels 1 to 3): put 3 stages in order (no reading needed).
 * - Ages 6 to 8 (levels 4 to 6): put 4 or 5 stages in a loop, starting anywhere in the loop.
 * - Ages 9 to 12 (levels 7 to 9): compare two life cycles side by side.
 */

export type LifeCyclesLevel =
  | {
      readonly mode: 'order';
      readonly cycleId: CycleId;
      /** Stages in the exact order of slots 0..N-1 for this round (rotated when starting mid-loop). */
      readonly stages: readonly StageDef[];
      /** Stage ids in the tray, shuffled out of slot order. */
      readonly tray: readonly string[];
      /** True when slot 0 starts anchored with `stages[0]` (always true for mid-loop starts). */
      readonly anchorFirst: boolean;
      /** True when displayed as a closed loop (ages 6 to 8). */
      readonly loop: boolean;
      /** Index in the cycle where the loop starts (0 for normal start). */
      readonly startOffset: number;
    }
  | {
      readonly mode: 'compare';
      readonly compareId: CompareId;
      readonly left: CycleId;
      readonly right: CycleId;
      readonly choices: readonly CompareKey[];
    };

export const MAX_DIFFICULTY = 9;

function isInOrder(ids: readonly string[], expected: readonly string[]): boolean {
  return ids.every((id, index) => id === expected[index]);
}

function shuffledStageIds(random: Random, expected: readonly string[]): string[] {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const order = random.shuffle(expected);
    if (!isInOrder(order, expected)) return order;
  }
  return [...expected.slice(1), ...expected.slice(0, 1)];
}

function rotate<T>(items: readonly T[], offset: number): T[] {
  const step = ((offset % items.length) + items.length) % items.length;
  return [...items.slice(step), ...items.slice(0, step)];
}

const COMPARE_KEYS: readonly CompareKey[] = [COMPARE_ANSWER, 'x', 'y'];

/** Pure: same seed and difficulty give the same life cycle round. */
export function generateLevel(seed: number, difficulty: number, _band: Band): LifeCyclesLevel {
  if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > MAX_DIFFICULTY) {
    throw new RangeError(`Life cycles has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  const random = createRandom(seed);

  // Ages 3 to 5: three stages in a line.
  if (difficulty <= 3) {
    const pool = difficulty === 1 ? CYCLES.slice(0, 4) : difficulty === 2 ? CYCLES.slice(0, 5) : CYCLES;
    const cycle = random.pick(pool);
    const stages = cycle.youngStages;
    const anchorFirst = difficulty === 1;
    const open = anchorFirst ? stages.slice(1) : stages;
    return {
      mode: 'order',
      cycleId: cycle.id,
      stages,
      tray: shuffledStageIds(
        random,
        open.map((stage) => stage.id),
      ),
      anchorFirst,
      loop: false,
      startOffset: 0,
    };
  }

  // Ages 6 to 8: four or five stages in a loop, starting anywhere from level 5 up.
  if (difficulty <= 6) {
    const fourStageCycles = CYCLES.filter((cycle) => cycle.fullStages.length === 4);
    const pool = difficulty === 4 || difficulty === 5 ? fourStageCycles : CYCLES;
    const cycle = random.pick(pool);
    const startOffset = difficulty === 4 ? 0 : random.int(0, cycle.fullStages.length - 1);
    const stages = rotate(cycle.fullStages, startOffset);
    // Anchoring slot 0 makes a mid-loop start unambiguous: every remaining stage has one right slot.
    const anchorFirst = true;
    const open = stages.slice(1);
    return {
      mode: 'order',
      cycleId: cycle.id,
      stages,
      tray: shuffledStageIds(
        random,
        open.map((stage) => stage.id),
      ),
      anchorFirst,
      loop: true,
      startOffset,
    };
  }

  // Ages 9 to 12: compare two life cycles side by side.
  const pool = COMPARISONS.filter((entry) => entry.minTier <= difficulty);
  const picked = random.pick(pool);
  return {
    mode: 'compare',
    compareId: picked.id,
    left: picked.left,
    right: picked.right,
    choices: random.shuffle(COMPARE_KEYS),
  };
}
