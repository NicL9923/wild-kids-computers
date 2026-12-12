import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { offer, tierAt } from '../../offer.ts';
import { FAMILIAR_ORGANS, ORGANS, SKIN_TONES, type OrganId } from '../../parts.ts';

/**
 * Inside your body: the voice names a job, and the child taps the part that does it. The pictures
 * are symbols, not a look inside a real body. Easier rounds stay with the heart, the lungs, and
 * the stomach. Later rounds add the brain, bones, and muscles.
 */

interface Tier {
  readonly count: number;
  readonly pool: readonly OrganId[];
}

const TIERS: readonly Tier[] = [
  { count: 2, pool: FAMILIAR_ORGANS },
  { count: 2, pool: ORGANS },
  { count: 3, pool: FAMILIAR_ORGANS },
  { count: 3, pool: ORGANS },
  { count: 4, pool: ORGANS },
];

export const MAX_DIFFICULTY = TIERS.length;

export interface InsideLevel {
  readonly answer: OrganId;
  readonly choices: readonly OrganId[];
  readonly tone: number;
}

export function generateLevel(seed: number, difficulty: number, _band: Band): InsideLevel {
  const tier = tierAt(TIERS, difficulty, 'Inside your body');
  const random = createRandom(seed);
  const answer = random.pick(tier.pool);
  return {
    answer,
    choices: offer(random, answer, tier.pool, tier.count),
    tone: random.int(0, SKIN_TONES - 1),
  };
}
