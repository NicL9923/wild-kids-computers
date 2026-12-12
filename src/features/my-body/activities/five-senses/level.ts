import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { offer, tierAt } from '../../offer.ts';
import { SENSE_PART, SENSE_PARTS, SENSES, SKIN_TONES, type ExternalId, type SenseId } from '../../parts.ts';

/**
 * Five senses: the voice asks which part helps you see, hear, smell, taste, or touch, and the
 * child taps that part. The question never says the part's name. More pictures make the row harder.
 * Taste is the mouth and touch is the hand, the parts a young child can find.
 */

const TIERS: readonly number[] = [2, 3, 4, 5];

export const MAX_DIFFICULTY = TIERS.length;

export interface SensesLevel {
  readonly sense: SenseId;
  readonly answer: ExternalId;
  readonly choices: readonly ExternalId[];
  readonly tone: number;
}

export function generateLevel(seed: number, difficulty: number, _band: Band): SensesLevel {
  const count = tierAt(TIERS, difficulty, 'Five senses');
  const random = createRandom(seed);
  const sense = random.pick(SENSES);
  const answer = SENSE_PART[sense];
  return {
    sense,
    answer,
    choices: offer(random, answer, SENSE_PARTS, count),
    tone: random.int(0, SKIN_TONES - 1),
  };
}
