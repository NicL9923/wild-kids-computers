import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';

/** The tricks a pop-up can try: something free, a scare, or something too good to miss. */
const POP_UPS = ['free-tablet', 'broken-computer', 'free-game', 'free-puppy', 'funny-video'] as const;

export type PopUpId = (typeof POP_UPS)[number];

/** Pop-ups to close at difficulty 1 to 5. */
export const POP_UP_COUNTS = [1, 2, 3, 4, 5] as const;

export interface PopUpsLevel {
  /** The pop-ups of one round, in the order they appear. */
  readonly popUps: readonly PopUpId[];
}

/** Difficulty adds one more pop-up, each a different trick. */
export function generateLevel(seed: number, difficulty: number, _band: Band): PopUpsLevel {
  const count = POP_UP_COUNTS[Math.min(Math.max(difficulty, 1), POP_UP_COUNTS.length) - 1] ?? POP_UP_COUNTS[0];
  return { popUps: createRandom(seed).sample(POP_UPS, count) };
}
