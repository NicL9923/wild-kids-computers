import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { offer, tierAt } from '../../offer.ts';
import { EXTERNAL, FAMILIAR_EXTERNAL, SKIN_TONES, type ExternalId } from '../../parts.ts';

/**
 * Find the part: a few big pictures, and the child taps the one that was named. Easier rounds
 * use the parts a young child can point to on their own body. Harder rounds add hair, ears, the
 * nose, an arm, and a leg, and put more pictures in the row.
 */

interface Tier {
  readonly count: number;
  readonly pool: readonly ExternalId[];
}

const TIERS: readonly Tier[] = [
  { count: 2, pool: FAMILIAR_EXTERNAL },
  { count: 2, pool: EXTERNAL },
  { count: 3, pool: FAMILIAR_EXTERNAL },
  { count: 3, pool: EXTERNAL },
  { count: 4, pool: FAMILIAR_EXTERNAL },
  { count: 4, pool: EXTERNAL },
];

export const MAX_DIFFICULTY = TIERS.length;

export interface FindLevel {
  readonly answer: ExternalId;
  readonly choices: readonly ExternalId[];
  /** Which complexion the people pictures use. It is the same for every picture, so it is not a clue. */
  readonly tone: number;
}

export function generateLevel(seed: number, difficulty: number, _band: Band): FindLevel {
  const tier = tierAt(TIERS, difficulty, 'Find the part');
  const random = createRandom(seed);
  const answer = random.pick(tier.pool);
  return {
    answer,
    choices: offer(random, answer, tier.pool, tier.count),
    tone: random.int(0, SKIN_TONES - 1),
  };
}
