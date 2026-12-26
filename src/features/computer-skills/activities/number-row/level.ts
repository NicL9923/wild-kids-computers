import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';

type DigitHelp = 'key' | 'row' | 'none';

export interface NumberRowLevel {
  readonly digits: readonly number[];
  readonly help: DigitHelp;
}

export const NEXT_DIGIT_MS = 1000;

interface Step {
  readonly pool: readonly number[];
  readonly count: number;
  readonly help: DigitHelp;
}

const YOUNG_POOL = [1, 2, 3, 4, 5] as const;
const ALL_DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export const YOUNG_STEPS: readonly Step[] = [
  { pool: YOUNG_POOL, count: 2, help: 'key' },
  { pool: YOUNG_POOL, count: 3, help: 'key' },
  { pool: YOUNG_POOL, count: 4, help: 'row' },
];

export const OLDER_STEPS: readonly Step[] = [
  { pool: YOUNG_POOL, count: 2, help: 'key' },
  { pool: ALL_DIGITS, count: 3, help: 'key' },
  { pool: ALL_DIGITS, count: 4, help: 'row' },
  { pool: ALL_DIGITS, count: 4, help: 'none' },
  { pool: ALL_DIGITS, count: 5, help: 'none' },
  { pool: ALL_DIGITS, count: 6, help: 'none' },
];

export function generateLevel(seed: number, difficulty: number, band: Band): NumberRowLevel {
  const table = band === 'band-3-5' ? YOUNG_STEPS : OLDER_STEPS;
  const step = table[difficulty - 1];
  if (!Number.isInteger(difficulty) || step === undefined) {
    throw new RangeError(
      `Number row has difficulty 1 to ${String(table.length)} for ${band}, not ${String(difficulty)}.`,
    );
  }
  const random = createRandom(seed);
  const digits = random.sample(step.pool, step.count);
  return { digits, help: step.help };
}
