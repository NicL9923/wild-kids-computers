import type { Random } from '../../../core/activityKit/random.ts';

/**
 * Builds `count` distinct whole-cent choices containing `answer` plus plausible candidates,
 * shuffled deterministically from `rng`. Never produces duplicate values or negative amounts
 * unless `allowNegative` is true.
 */
export function buildAmountChoices(params: {
  readonly rng: Random;
  readonly answer: number;
  readonly candidates: readonly number[];
  readonly fallbackStepCents: number;
  readonly count?: number;
  readonly allowNegative?: boolean;
}): readonly number[] {
  const { rng, answer, candidates, fallbackStepCents, count = 4, allowNegative = false } = params;
  const chosen = new Set<number>([answer]);

  for (const candidate of candidates) {
    if (chosen.size >= count) break;
    const rounded = Math.round(candidate);
    if (!allowNegative && rounded < 0) continue;
    if (rounded !== answer) chosen.add(rounded);
  }

  let mult = 1;
  while (chosen.size < count) {
    const up = answer + fallbackStepCents * mult;
    if (!chosen.has(up)) chosen.add(up);
    if (chosen.size >= count) break;
    const down = answer - fallbackStepCents * mult;
    if ((allowNegative || down >= 0) && !chosen.has(down)) chosen.add(down);
    mult += 1;
  }

  return rng.shuffle([...chosen]);
}
