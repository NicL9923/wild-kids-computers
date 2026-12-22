import type { Random } from '../../../core/activityKit/random.ts';

/**
 * Number choices for the math activities. A level offers the answer once and wrong choices
 * that are near it, so a child who counts or reasons carefully can tell them apart, and a guess
 * is not rewarded by an answer that stands out.
 */

/** The whole numbers within `spread` of `answer`, other than the answer, from `min` to `max`. */
export function nearby(answer: number, spread: number, min: number, max: number): number[] {
  const found: number[] = [];
  for (let value = answer - spread; value <= answer + spread; value += 1) {
    if (value !== answer && value >= min && value <= max) found.push(value);
  }
  return found;
}

/**
 * The answer and `total - 1` wrong choices, smallest first. Where the answer sits in that row is
 * drawn first, each place alike, so no place says which number it is. Only near the end of the
 * numbers, with nothing smaller or larger left to offer, does the place lean one way.
 *
 * On each side, wrong choices come from the first pool, such as the mistake children make most,
 * then from the next pool, and so on; within a pool they are drawn at random. A candidate equal
 * to the answer or to an earlier candidate is dropped, so the answer is offered exactly once.
 * Give pools wide enough to fill a whole row on either side. Throws when they cannot fill a row.
 */
export function pickChoices(
  random: Random,
  answer: number,
  total: number,
  ...pools: readonly (readonly number[])[]
): number[] {
  const wanted = total - 1;
  const taken = new Set([answer]);
  const tiers = pools.map((pool) => {
    const fresh = [...new Set(pool)].filter((value) => !taken.has(value));
    for (const value of fresh) taken.add(value);
    return fresh;
  });
  const below = tiers.map((tier) => tier.filter((value) => value < answer));
  const above = tiers.map((tier) => tier.filter((value) => value > answer));
  const [smallest, largest] = [countOf(below), countOf(above)];
  if (smallest + largest < wanted) {
    throw new RangeError(
      `${String(total)} choices for ${String(answer)} need ${String(wanted)} other numbers, found ${String(smallest + largest)}.`,
    );
  }
  // How many choices are smaller than the answer, which is its place in the row.
  const place = Math.min(smallest, Math.max(wanted - largest, random.int(0, wanted)));
  return [...draw(random, below, place), answer, ...draw(random, above, wanted - place)].toSorted((a, b) => a - b);
}

function countOf(tiers: readonly (readonly number[])[]): number {
  return tiers.reduce((sum, tier) => sum + tier.length, 0);
}

/** `count` numbers from the tiers, taking each tier before the next. */
function draw(random: Random, tiers: readonly (readonly number[])[], count: number): number[] {
  const found: number[] = [];
  for (const tier of tiers) found.push(...random.sample(tier, Math.min(count - found.length, tier.length)));
  return found;
}
