import type { Band } from '../../../../core/bands.ts';
import { createRandom, type Random } from '../../../../core/activityKit/random.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';
import { nearby, pickChoices } from '../../math/choices.ts';

/**
 * Share it out: division as sharing things onto plates, the same number on each. The child can
 * deal them out one round at a time, then picks how many each plate gets. At first the things are
 * on screen, then the sentence with a sign for dividing joins them, then only the sentence, and
 * at the top some things are left over.
 */

/** What the child sees: the things, the things and the division, or the division alone. */
type Show = 'things' | 'both' | 'fact';

interface Tier {
  readonly groups: readonly number[];
  readonly each: readonly number[];
  readonly show: Show;
  readonly remainder: boolean;
}

const span = (low: number, high: number) => Array.from({ length: high - low + 1 }, (_, index) => low + index);

/** One entry per difficulty, 1 first. */
const TIERS: readonly Tier[] = [
  { groups: span(2, 3), each: span(2, 4), show: 'things', remainder: false },
  { groups: span(2, 5), each: span(2, 5), show: 'things', remainder: false },
  { groups: span(2, 5), each: span(3, 8), show: 'both', remainder: false },
  { groups: span(3, 10), each: span(3, 10), show: 'fact', remainder: false },
  { groups: span(2, 5), each: span(2, 6), show: 'things', remainder: true },
  { groups: span(3, 9), each: span(3, 9), show: 'fact', remainder: true },
];

export const MAX_SHARE_DIFFICULTY = TIERS.length;

const THINGS = ['cookie', 'strawberry', 'apple', 'cupcake', 'shell', 'crayon'] as const satisfies readonly EmojiId[];

/** An answer with things left over: how many on each plate, and how many are left. */
export interface Share {
  readonly each: number;
  readonly left: number;
}

export interface ShareLevel {
  readonly total: number;
  readonly groups: number;
  /** How many each plate gets. */
  readonly answer: number;
  readonly left: number;
  readonly kind: (typeof THINGS)[number];
  readonly show: Show;
  /** The numbers to choose from, smallest first, when nothing is left over. Otherwise empty. */
  readonly choices: readonly number[];
  /** The pairs to choose from when something is left over, in screen order. Otherwise empty. */
  readonly pairs: readonly Share[];
}

export const shareKey = (share: Share) => `${String(share.each)}r${String(share.left)}`;

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(
      `Share it out has difficulty 1 to ${String(MAX_SHARE_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  }
  return tier;
}

/**
 * The pairs a child gives by mistake: one more or fewer on each plate, one more or fewer left
 * over, and stopping a round early, which leaves enough to share again.
 */
function wrongShares({ each, left }: Share, groups: number): Share[] {
  return [
    { each: each + 1, left },
    { each: each - 1, left },
    { each, left: left + 1 },
    { each, left: left - 1 },
    { each: each - 1, left: left + groups },
    { each: left, left: each },
  ].filter((share) => share.each >= 1 && share.left >= 0 && shareKey(share) !== shareKey({ each, left }));
}

function pairChoices(random: Random, right: Share, groups: number): Share[] {
  const wrong = new Map(wrongShares(right, groups).map((share) => [shareKey(share), share]));
  return random.shuffle([right, ...random.sample([...wrong.values()], 3)]);
}

/** Pure: the same seed, difficulty, and band give the same round. */
export function generateLevel(seed: number, difficulty: number, _band: Band): ShareLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const groups = random.pick(tier.groups);
  const each = random.pick(tier.each);
  const left = tier.remainder ? random.int(1, groups - 1) : 0;
  const total = groups * each + left;
  const kind = random.pick(THINGS);
  const choices = tier.remainder
    ? []
    : pickChoices(
        random,
        each,
        4,
        [each - 1, each + 1, groups, each + 2].filter((value) => value >= 1),
        nearby(each, 3, 1, 100),
      );
  const pairs = tier.remainder ? pairChoices(random, { each, left }, groups) : [];
  return { total, groups, answer: each, left, kind, show: tier.show, choices, pairs };
}
