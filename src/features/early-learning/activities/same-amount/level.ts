import type { Band } from '../../../../core/bands.ts';
import { createRandom, type Random } from '../../../../core/activityKit/random.ts';
import { nearby, pickChoices } from '../../math/choices.ts';
import { equalPicture, fractionKey, sameValue, type Fraction, type Picture, type Shape } from '../fractions/level.ts';

/**
 * Same amount: equivalent fractions on the fraction pictures. The child finds a picture that
 * shows as much, says how many smaller parts make it, picks the fraction that names it, and at
 * the top finds the one with the fewest parts. Pictures lead, then step back until help is needed.
 */

type Mode = 'picture' | 'count' | 'choose' | 'fewest';

interface Tier {
  readonly mode: Mode;
  /** The denominators of the fraction with fewest parts. */
  readonly denominators: readonly number[];
  /** Only one part, such as one third. */
  readonly unit: boolean;
  /** How many smaller parts each part is cut into. */
  readonly factors: readonly number[];
  /** Whether the pictures show before the tries run out. */
  readonly pictures: boolean;
}

/** One entry per difficulty, 1 first. */
const TIERS: readonly Tier[] = [
  { mode: 'picture', denominators: [2, 3, 4], unit: true, factors: [2, 3], pictures: true },
  { mode: 'picture', denominators: [2, 3, 4, 5, 6], unit: false, factors: [2], pictures: true },
  { mode: 'count', denominators: [2, 3, 4], unit: false, factors: [2, 3], pictures: true },
  { mode: 'choose', denominators: [2, 3, 4, 5, 6], unit: false, factors: [2, 3], pictures: true },
  { mode: 'count', denominators: [2, 3, 4, 5, 6], unit: false, factors: [2, 3, 4], pictures: false },
  { mode: 'fewest', denominators: [2, 3, 4, 5, 6], unit: false, factors: [2, 3, 4], pictures: false },
];

export const MAX_SAME_DIFFICULTY = TIERS.length;

/** The most parts any picture or fraction has. */
export const MOST_PARTS = 12;

/** Denominators with names to say. */
const NAMED = new Set([2, 3, 4, 5, 6, 8, 9, 10, 12]);

export interface SameLevel {
  readonly mode: Mode;
  /** The fraction shown. */
  readonly target: Fraction;
  /** The same amount with more parts, or with the fewest for `fewest`. */
  readonly equal: Fraction;
  readonly factor: number;
  readonly showPictures: boolean;
  /** The picture of the target. */
  readonly shown: Picture;
  /** For `picture`: the pictures to choose from. Otherwise empty. */
  readonly pictures: readonly Picture[];
  /** For `choose` and `fewest`: the fractions to choose from. Otherwise empty. */
  readonly fractions: readonly Fraction[];
  /** For `count`: the numbers of parts to choose from, smallest first. Otherwise empty. */
  readonly choices: readonly number[];
  /** A picture id, a fraction key, or for `count` the number of parts. */
  readonly answer: string | number;
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`Same amount has difficulty 1 to ${String(MAX_SAME_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  return tier;
}

const divides = (a: number, b: number): number => (b === 0 ? a : divides(b, a % b));

interface Pair {
  readonly fewest: Fraction;
  readonly factor: number;
  readonly more: Fraction;
}

/** Every pair of the tier: a fraction in its fewest parts, and the same amount cut finer. */
function pairsFor({ denominators, unit, factors }: Tier): Pair[] {
  return denominators.flatMap((denominator) =>
    Array.from({ length: unit ? 1 : denominator - 1 }, (_, index) => index + 1)
      .filter((numerator) => divides(denominator, numerator) === 1)
      .flatMap((numerator) =>
        factors
          .filter((factor) => denominator * factor <= MOST_PARTS && NAMED.has(denominator * factor))
          .map((factor) => ({
            fewest: { numerator, denominator },
            factor,
            more: { numerator: numerator * factor, denominator: denominator * factor },
          })),
      ),
  );
}

const fraction = (numerator: number, denominator: number): Fraction => ({ numerator, denominator });

/** A proper fraction with a name, of a different amount than `target` and every one in `taken`. */
function fits(candidate: Fraction, target: Fraction, taken: readonly Fraction[]): boolean {
  const { numerator, denominator } = candidate;
  if (numerator < 1 || numerator >= denominator || !NAMED.has(denominator)) return false;
  return ![target, ...taken].some((other) => sameValue(other, candidate));
}

/** `count` wrong fractions, taking the likely mistakes first and then any others. */
function wrong(
  random: Random,
  target: Fraction,
  likely: readonly Fraction[],
  others: readonly Fraction[],
  count: number,
): Fraction[] {
  const chosen: Fraction[] = [];
  for (const candidate of [...random.shuffle(likely), ...random.shuffle(others)]) {
    if (chosen.length < count && fits(candidate, target, chosen)) chosen.push(candidate);
  }
  return chosen;
}

/** Fractions with `denominator` parts, any number shaded. */
const allOf = (denominator: number) =>
  Array.from({ length: denominator - 1 }, (_, index) => fraction(index + 1, denominator));

/** Pure: the same seed, difficulty, and band give the same round. */
export function generateLevel(seed: number, difficulty: number, _band: Band): SameLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const { fewest, factor, more } = random.pick(pairsFor(tier));
  const shape: Shape = random.pick(['circle', 'bar'] as const);
  const picture = (id: string, value: Fraction) => equalPicture(random, id, shape, value, 'together');
  const [target, equal] = tier.mode === 'fewest' ? [more, fewest] : [fewest, more];
  const { numerator: n, denominator: d } = fewest;
  const base = { mode: tier.mode, target, equal, factor, showPictures: tier.pictures, shown: picture('shown', target) };
  const empty = { pictures: [], fractions: [], choices: [] };

  if (tier.mode === 'count') {
    const parts = equal.numerator;
    const mistakes = [n, n + equal.denominator - d, equal.denominator - parts, factor];
    // Numbers past the whole stay on offer, so the answer is not always near the top of its row.
    const choices = pickChoices(
      random,
      parts,
      4,
      mistakes.filter((value) => value >= 1 && value <= MOST_PARTS),
      nearby(parts, 4, 1, MOST_PARTS),
    );
    return { ...base, ...empty, choices, answer: parts };
  }

  if (tier.mode === 'picture') {
    const likely = [
      fraction(equal.numerator - 1, equal.denominator),
      fraction(equal.numerator + 1, equal.denominator),
      fraction(n, equal.denominator),
    ];
    const values = random.shuffle([equal, ...wrong(random, target, likely, allOf(equal.denominator), 2)]);
    const pictures = values.map((value, index) => picture(`picture-${String(index)}`, value));
    return { ...base, ...empty, pictures, answer: `picture-${String(values.indexOf(equal))}` };
  }

  // Adding the same number to the top and bottom, or taking it away, is the classic mistake.
  const likely =
    tier.mode === 'choose'
      ? [
          fraction(n + factor, d + factor),
          fraction(n, equal.denominator),
          fraction(equal.numerator + 1, equal.denominator),
          fraction(equal.numerator - 1, equal.denominator),
        ]
      : [
          fraction(target.numerator - factor, target.denominator - factor),
          fraction(n + 1, d),
          fraction(n - 1, d),
          fraction(n, d + 1),
        ];
  const others = [...NAMED]
    .filter((denominator) => tier.mode === 'choose' || denominator <= target.denominator)
    .flatMap(allOf);
  const fractions = random.shuffle([equal, ...wrong(random, target, likely, others, 3)]);
  return { ...base, ...empty, fractions, answer: fractionKey(equal) };
}
