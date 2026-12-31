import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';
import { nearby, pickChoices } from '../../math/choices.ts';

/**
 * Story problems: hears a short math story and uses one clear diagram per problem type:
 * - `part-whole`: whole bar on top, one known part and one missing part below.
 * - `compare`: two aligned rows showing the difference between two groups.
 * - `start-unknown`: an unknown starting amount, a change (some join or leave), and the end total.
 */

type StoryMode = 'part-whole' | 'compare' | 'start-unknown';
type StoryAction = 'part' | 'more' | 'joined' | 'left';

interface Tier {
  readonly modes: readonly StoryMode[];
  readonly actions: readonly StoryAction[];
  readonly minWhole: number;
  readonly maxWhole: number;
  readonly choices: 3 | 4;
}

const TIERS: readonly Tier[] = [
  { modes: ['part-whole'], actions: ['part'], minWhole: 3, maxWhole: 5, choices: 3 },
  { modes: ['part-whole'], actions: ['part'], minWhole: 4, maxWhole: 6, choices: 3 },
  { modes: ['part-whole'], actions: ['part'], minWhole: 5, maxWhole: 10, choices: 3 },
  { modes: ['compare'], actions: ['more'], minWhole: 5, maxWhole: 10, choices: 4 },
  { modes: ['part-whole'], actions: ['part'], minWhole: 8, maxWhole: 15, choices: 4 },
  { modes: ['compare'], actions: ['more'], minWhole: 8, maxWhole: 15, choices: 4 },
  { modes: ['start-unknown'], actions: ['joined'], minWhole: 6, maxWhole: 14, choices: 4 },
  { modes: ['start-unknown'], actions: ['joined', 'left'], minWhole: 8, maxWhole: 20, choices: 4 },
  {
    modes: ['part-whole', 'compare', 'start-unknown'],
    actions: ['part', 'more', 'joined', 'left'],
    minWhole: 10,
    maxWhole: 20,
    choices: 4,
  },
];

export const MAX_STORY_DIFFICULTY = TIERS.length;

const STORY_THINGS = [
  'pear',
  'apple',
  'strawberry',
  'duck',
  'frog',
  'cookie',
  'cupcake',
  'flower',
] as const satisfies readonly EmojiId[];

export interface StoryLevel {
  readonly mode: StoryMode;
  readonly action: StoryAction;
  /**
   * Meaning by mode:
   * - `part-whole`: `first` is the whole, `second` is the known part, `answer` is the missing part.
   * - `compare`: `first` is the larger row, `second` is the smaller row, `answer` is the difference.
   * - `start-unknown` + `joined`: `first` is the end total, `second` is how many joined, `answer` is start.
   * - `start-unknown` + `left`: `first` is how many are left at end, `second` is how many left, `answer` is start.
   */
  readonly first: number;
  readonly second: number;
  readonly answer: number;
  readonly kind: (typeof STORY_THINGS)[number];
  readonly choices: readonly number[];
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(
      `Story problems has difficulty 1 to ${String(MAX_STORY_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  }
  return tier;
}

/** Pure: the same seed, difficulty, and band give the same round. */
export function generateLevel(seed: number, difficulty: number, _band: Band): StoryLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const mode = random.pick(tier.modes);
  const kind = random.pick(STORY_THINGS);

  let action: StoryAction;
  let first: number;
  let second: number;
  let answer: number;

  if (mode === 'part-whole') {
    action = 'part';
    const whole = random.int(tier.minWhole, tier.maxWhole);
    const known = random.int(1, whole - 1);
    first = whole;
    second = known;
    answer = whole - known;
  } else if (mode === 'compare') {
    action = 'more';
    const big = random.int(tier.minWhole, tier.maxWhole);
    const small = random.int(1, big - 1);
    first = big;
    second = small;
    answer = big - small;
  } else {
    const allowedActions = tier.actions.filter((a): a is 'joined' | 'left' => a === 'joined' || a === 'left');
    action = random.pick(allowedActions.length > 0 ? allowedActions : (['joined'] as const));
    if (action === 'joined') {
      const endTotal = random.int(tier.minWhole, tier.maxWhole);
      const added = random.int(1, endTotal - 1);
      first = endTotal;
      second = added;
      answer = endTotal - added;
    } else {
      const startTotal = random.int(tier.minWhole, tier.maxWhole);
      const leftCount = random.int(1, startTotal - 1);
      first = startTotal - leftCount;
      second = leftCount;
      answer = startTotal;
    }
  }

  // Plausible mistake: using the opposite operation (e.g. adding whole + part instead of subtracting).
  const oppositeMistake = mode === 'start-unknown' && action === 'left' ? Math.abs(first - second) : first + second;
  const wrongPool = [oppositeMistake, answer - 1, answer + 1, answer - 2, answer + 2].filter(
    (value) => value >= 1 && value <= 30,
  );
  const choices = pickChoices(random, answer, tier.choices, wrongPool, nearby(answer, 4, 1, 30));

  return { mode, action, first, second, answer, kind, choices };
}
