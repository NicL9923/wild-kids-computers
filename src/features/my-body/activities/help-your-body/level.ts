import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { offer, tierAt } from '../../offer.ts';
import { FAMILIAR_HABITS, HABITS, SKIN_TONES, type HabitId } from '../../parts.ts';

/**
 * Help your body: a short situation, such as being thirsty, and pictures of habits. The child
 * taps the one that helps. Easier rounds use washing, drinking, sleeping, and eating. Later
 * rounds add brushing teeth and moving.
 */

interface Tier {
  readonly count: number;
  readonly pool: readonly HabitId[];
}

const TIERS: readonly Tier[] = [
  { count: 2, pool: FAMILIAR_HABITS },
  { count: 2, pool: HABITS },
  { count: 3, pool: FAMILIAR_HABITS },
  { count: 3, pool: HABITS },
  { count: 4, pool: HABITS },
];

export const MAX_DIFFICULTY = TIERS.length;

export interface HabitsLevel {
  readonly answer: HabitId;
  readonly choices: readonly HabitId[];
  readonly tone: number;
}

export function generateLevel(seed: number, difficulty: number, _band: Band): HabitsLevel {
  const tier = tierAt(TIERS, difficulty, 'Help your body');
  const random = createRandom(seed);
  const answer = random.pick(tier.pool);
  return {
    answer,
    choices: offer(random, answer, tier.pool, tier.count),
    tone: random.int(0, SKIN_TONES - 1),
  };
}
