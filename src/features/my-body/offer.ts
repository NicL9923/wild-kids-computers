import type { Random } from '../../core/activityKit/random.ts';

/**
 * The answer and `count - 1` other pictures from `pool`, in random order. The answer is offered
 * once. Throws when the pool cannot fill the row, so a level never shows a short row.
 */
export function offer<T extends string>(random: Random, answer: T, pool: readonly T[], count: number): T[] {
  if (count < 2) throw new RangeError(`A round needs at least 2 choices, not ${String(count)}.`);
  if (!pool.includes(answer)) throw new Error('The answer is not in the pool.');
  const others = pool.filter((item) => item !== answer);
  const wanted = count - 1;
  if (others.length < wanted) {
    throw new Error(`Need ${String(wanted)} other choices and the pool has ${String(others.length)}.`);
  }
  return random.shuffle([answer, ...random.sample(others, wanted)]);
}

/** The tier for a 1-based difficulty, or a throw when the difficulty is not one this activity has. */
export function tierAt<T>(tiers: readonly T[], difficulty: number, name: string): T {
  const tier = tiers[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`${name} has difficulty 1 to ${String(tiers.length)}, not ${String(difficulty)}.`);
  }
  return tier;
}
