import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';
import { nearby, pickChoices } from '../../math/choices.ts';

/**
 * Times tables: rows of things to count, then the fact as numbers, then missing-factor facts
 * (? × 6 = 42), and up to 12 × 12 in `past`. No timer and no speed element. When only the fact
 * shows, two wrong tries bring the array back as help.
 */

type Show = 'array' | 'both' | 'fact';
type AskKind = 'product' | 'factor-left' | 'factor-right';

interface Tier {
  readonly rows: readonly number[];
  readonly columns: readonly number[];
  readonly show: Show;
  readonly ask: 'product' | 'factor';
  readonly choices: 3 | 4;
}

const span = (low: number, high: number) => Array.from({ length: high - low + 1 }, (_, index) => low + index);

/** One entry per difficulty, 1 first. */
export const TIERS: readonly Tier[] = [
  { rows: span(2, 3), columns: span(2, 5), show: 'array', ask: 'product', choices: 3 },
  { rows: span(2, 5), columns: span(2, 5), show: 'array', ask: 'product', choices: 3 },
  { rows: span(2, 5), columns: [2, 5, 10], show: 'both', ask: 'product', choices: 4 },
  { rows: span(2, 6), columns: span(2, 6), show: 'both', ask: 'product', choices: 4 },
  { rows: span(1, 10), columns: [2, 5, 10], show: 'fact', ask: 'product', choices: 4 },
  { rows: span(2, 6), columns: span(2, 6), show: 'fact', ask: 'product', choices: 4 },
  { rows: span(2, 10), columns: span(2, 10), show: 'fact', ask: 'product', choices: 4 },
  { rows: span(6, 10), columns: span(6, 10), show: 'fact', ask: 'product', choices: 4 },
  { rows: span(2, 9), columns: span(2, 9), show: 'fact', ask: 'factor', choices: 4 },
  { rows: span(6, 12), columns: span(6, 12), show: 'fact', ask: 'product', choices: 4 },
  { rows: span(4, 12), columns: span(4, 12), show: 'fact', ask: 'factor', choices: 4 },
];

export const MAX_TIMES_DIFFICULTY = TIERS.length;

const THINGS = [
  'apple',
  'strawberry',
  'cookie',
  'cupcake',
  'egg',
  'flower',
  'leaf',
  'shell',
  'soccer-ball',
  'crayon',
] as const satisfies readonly EmojiId[];

export interface TimesLevel {
  readonly rows: number;
  readonly columns: number;
  readonly product: number;
  readonly ask: AskKind;
  readonly answer: number;
  readonly kind: (typeof THINGS)[number];
  readonly show: Show;
  /** The numbers to choose from, smallest first. */
  readonly choices: readonly number[];
}

export function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(
      `Times tables has difficulty 1 to ${String(MAX_TIMES_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  }
  return tier;
}

/**
 * The products children give by mistake: a neighboring fact, one row more or fewer, one more or
 * fewer in each row, and adding instead of multiplying.
 */
export function mistakesFor(rows: number, columns: number, maxVal = 100): number[] {
  return [
    (rows - 1) * columns,
    (rows + 1) * columns,
    rows * (columns - 1),
    rows * (columns + 1),
    rows + columns,
    (rows + 2) * columns,
  ].filter((value) => value >= 1 && value <= maxVal);
}

/** Pure: the same seed, difficulty, and band give the same round. */
export function generateLevel(seed: number, difficulty: number, _band: Band): TimesLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const rows = random.pick(tier.rows);
  const columns = random.pick(tier.columns);
  const product = rows * columns;
  const kind = random.pick(THINGS);

  if (tier.ask === 'factor') {
    const ask: AskKind = random.next() < 0.5 ? 'factor-left' : 'factor-right';
    const answer = ask === 'factor-left' ? rows : columns;
    const maxFactor = Math.max(...tier.rows, ...tier.columns, 12);
    const choices = pickChoices(
      random,
      answer,
      tier.choices,
      nearby(answer, 2, 1, maxFactor),
      nearby(answer, 5, 1, maxFactor),
    );
    return { rows, columns, product, ask, answer, kind, show: tier.show, choices };
  }

  const maxVal = product > 100 ? 150 : 100;
  const near = [product - 2, product - 1, product + 1, product + 2].filter((value) => value >= 1 && value <= maxVal);
  const choices = pickChoices(
    random,
    product,
    tier.choices,
    mistakesFor(rows, columns, maxVal),
    near,
    nearby(product, tier.choices - 1, 1, maxVal),
  );
  return { rows, columns, product, ask: 'product', answer: product, kind, show: tier.show, choices };
}
