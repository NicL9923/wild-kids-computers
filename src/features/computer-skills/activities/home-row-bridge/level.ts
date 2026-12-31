import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';

/**
 * Home-row bridge for ages 6 to 8 (with `past` levels 6 and 7 for children who grow further):
 * starts by feeling F and J, then builds across D/K, S/L/A, G/H, and short home-row phrases.
 * Every prompt is referenced by its string key so English and Spanish both type real home-row
 * words without accents or extra rows.
 */

export const LEVEL_POOLS = {
  1: ['w_ff', 'w_jj', 'w_fj', 'w_jf', 'w_ffj', 'w_jjf', 'w_fjf', 'w_jfj'],
  2: ['w_df', 'w_jk', 'w_fd', 'w_kj', 'w_dk', 'w_kd', 'w_fdk', 'w_jkd'],
  3: ['w_as', 'w_all', 'w_ask', 'w_dad', 'w_lad', 'w_add', 'w_lass', 'w_fall'],
  4: ['w_flask', 'w_salad', 'w_falls', 'w_asks', 'w_adds', 'w_dads', 'w_lads', 'w_salads'],
  5: ['w_had', 'w_glad', 'w_half', 'w_flag', 'w_hall', 'w_dash', 'w_glass', 'w_flash'],
  6: ['p_askDad', 'p_gladLad', 'p_halfGlass', 'p_allFlags', 'p_addDash', 'p_aSalad', 'p_aHall', 'p_dadAsks'],
  7: ['p_dadSalad', 'p_gladAsks', 'p_flagsFlash', 'p_glassFalls', 'p_dadDash', 'p_ladFlask'],
} as const;

export type HomeRowTier = keyof typeof LEVEL_POOLS;
export type HomeRowWordKey = (typeof LEVEL_POOLS)[HomeRowTier][number];

/** Keys introduced up to each tier, for fairness tests in English and Spanish. */
export const ALLOWED_KEYS_BY_TIER: Readonly<Record<HomeRowTier, readonly string[]>> = {
  1: ['f', 'j'],
  2: ['d', 'f', 'j', 'k'],
  3: ['a', 's', 'd', 'f', 'j', 'k', 'l'],
  4: ['a', 's', 'd', 'f', 'j', 'k', 'l'],
  5: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  6: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ' '],
  7: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ' '],
};

export interface HomeRowLevel {
  readonly difficulty: HomeRowTier;
  /** When true, the round opens by feeling F and J before typing the prompts. */
  readonly restFirst: boolean;
  /** When true, keys are familiar enough to invite looking at the screen instead of hands. */
  readonly lookAtScreen: boolean;
  readonly words: readonly HomeRowWordKey[];
}

export const WORDS_PER_ROUND = 3;
export const WORD_DONE_PAUSE_MS = 900;

function clampTier(difficulty: number): HomeRowTier {
  const clamped = Math.min(Math.max(Math.round(difficulty), 1), 7);
  if (clamped === 1) return 1;
  if (clamped === 2) return 2;
  if (clamped === 3) return 3;
  if (clamped === 4) return 4;
  if (clamped === 5) return 5;
  if (clamped === 6) return 6;
  return 7;
}

export function generateLevel(seed: number, difficulty: number, _band: Band): HomeRowLevel {
  const random = createRandom(seed);
  const tier = clampTier(difficulty);
  const pool: readonly HomeRowWordKey[] = LEVEL_POOLS[tier];
  const words = random.sample(pool, WORDS_PER_ROUND);
  return {
    difficulty: tier,
    restFirst: tier <= 2,
    lookAtScreen: tier >= 5,
    words,
  };
}
