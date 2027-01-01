import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';
import { nearby, pickChoices } from '../../math/choices.ts';

/**
 * Story problems: hears a short, concrete story with a character, setting, and event, and uses a
 * matching picture diagram for each problem type:
 * - `separate`: start with a whole group, some leave, find how many are still there.
 * - `join-result`: start with a group, more join, find how many are there now.
 * - `join-part`: start with a group, some more join to reach a known total, find how many joined.
 * - `compare`: two characters have aligned groups; find how many more one has.
 * - `start-joined` / `start-left`: unknown start, a change happens, find how many were at the start.
 *
 * Across these types, words like "more" and "left/away" appear with both addition and subtraction,
 * so a key word alone never gives the answer.
 */

export type StorySetting = 'pond' | 'log' | 'orchard' | 'kitchen' | 'garden' | 'beach' | 'picnic' | 'treehouse';

export type StoryType = 'separate' | 'join-result' | 'join-part' | 'compare' | 'start-joined' | 'start-left';

export const STORY_SETTINGS: readonly { readonly id: StorySetting; readonly object: EmojiId }[] = [
  { id: 'pond', object: 'duck' },
  { id: 'log', object: 'frog' },
  { id: 'orchard', object: 'apple' },
  { id: 'kitchen', object: 'cookie' },
  { id: 'garden', object: 'flower' },
  { id: 'beach', object: 'shell' },
  { id: 'picnic', object: 'strawberry' },
  { id: 'treehouse', object: 'bird' },
];

interface Tier {
  readonly types: readonly StoryType[];
  readonly minWhole: number;
  readonly maxWhole: number;
  readonly choices: 3 | 4;
}

const TIERS: readonly Tier[] = [
  { types: ['separate', 'join-result'], minWhole: 3, maxWhole: 5, choices: 3 },
  { types: ['separate', 'join-result', 'join-part'], minWhole: 4, maxWhole: 6, choices: 3 },
  { types: ['separate', 'join-result', 'join-part'], minWhole: 5, maxWhole: 10, choices: 3 },
  { types: ['compare'], minWhole: 5, maxWhole: 10, choices: 4 },
  { types: ['separate', 'join-result', 'join-part'], minWhole: 8, maxWhole: 15, choices: 4 },
  { types: ['compare'], minWhole: 8, maxWhole: 15, choices: 4 },
  { types: ['start-joined'], minWhole: 6, maxWhole: 14, choices: 4 },
  { types: ['start-joined', 'start-left'], minWhole: 8, maxWhole: 20, choices: 4 },
  {
    types: ['separate', 'join-result', 'join-part', 'compare', 'start-joined', 'start-left'],
    minWhole: 10,
    maxWhole: 20,
    choices: 4,
  },
];

export const MAX_STORY_DIFFICULTY = TIERS.length;

export interface StoryLevel {
  readonly mode: StoryType;
  readonly setting: StorySetting;
  readonly kind: EmojiId;
  /**
   * Meaning by mode:
   * - `separate`: `first` is the starting whole, `second` is how many went away, `answer` is remaining.
   * - `join-result`: `first` is the starting group, `second` is how many joined, `answer` is total now.
   * - `join-part`: `first` is the total in all, `second` is the starting group, `answer` is how many joined.
   * - `compare`: `first` is the larger group, `second` is the smaller group, `answer` is the difference.
   * - `start-joined`: `first` is the end total, `second` is how many joined, `answer` is the start.
   * - `start-left`: `first` is how many are left at the end, `second` is how many went away, `answer` is the start.
   */
  readonly first: number;
  readonly second: number;
  readonly answer: number;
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
  const storyType = random.pick(tier.types);
  const chosenSetting = random.pick(STORY_SETTINGS);

  let first: number;
  let second: number;
  let answer: number;

  switch (storyType) {
    case 'separate': {
      const whole = random.int(tier.minWhole, tier.maxWhole);
      const gone = random.int(1, whole - 1);
      first = whole;
      second = gone;
      answer = whole - gone;
      break;
    }
    case 'join-result': {
      const total = random.int(tier.minWhole, tier.maxWhole);
      const start = random.int(2, total - 1);
      const added = total - start;
      first = start;
      second = added;
      answer = total;
      break;
    }
    case 'join-part': {
      const whole = random.int(Math.max(4, tier.minWhole), tier.maxWhole);
      const known = random.int(2, whole - 1);
      first = whole;
      second = known;
      answer = whole - known;
      break;
    }
    case 'compare': {
      const big = random.int(tier.minWhole, tier.maxWhole);
      const small = random.int(2, big - 1);
      first = big;
      second = small;
      answer = big - small;
      break;
    }
    case 'start-joined': {
      const endTotal = random.int(tier.minWhole, tier.maxWhole);
      const added = random.int(2, endTotal - 2);
      first = endTotal;
      second = added;
      answer = endTotal - added;
      break;
    }
    case 'start-left': {
      const startTotal = random.int(tier.minWhole, tier.maxWhole);
      const leftCount = random.int(2, startTotal - 2);
      first = startTotal - leftCount;
      second = leftCount;
      answer = startTotal;
      break;
    }
  }

  // Plausible mistake: using the opposite operation, kept within a sensible distance of the answer.
  const oppositeMistake =
    storyType === 'join-result' || storyType === 'start-left' ? Math.abs(first - second) : first + second;
  const maxChoice = Math.min(28, Math.max(answer + 8, tier.maxWhole + 4));
  const wrongPool = [
    oppositeMistake >= 1 && oppositeMistake <= maxChoice && Math.abs(oppositeMistake - answer) <= 12
      ? oppositeMistake
      : -1,
    answer - 1,
    answer + 1,
    answer - 2,
    answer + 2,
  ].filter((value) => value >= 1 && value <= maxChoice);
  const choices = pickChoices(random, answer, tier.choices, wrongPool, nearby(answer, 4, 1, maxChoice));

  return {
    mode: storyType,
    setting: chosenSetting.id,
    kind: chosenSetting.object,
    first,
    second,
    answer,
    choices,
  };
}
