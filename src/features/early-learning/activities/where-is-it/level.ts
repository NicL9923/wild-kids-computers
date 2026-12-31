import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

/**
 * Where is it?: position words (on, in, under, behind, next to, in front of) for ages 3 to 8.
 * The child carries a friendly critter to the spoken spot around a prop. No reading required.
 */

export const CRITTERS = [
  'ladybug',
  'frog',
  'cat',
  'dog',
  'fox',
  'duck',
  'bee',
  'turtle',
] as const satisfies readonly EmojiId[];
export type Critter = (typeof CRITTERS)[number];

export const PLACES = ['box', 'table', 'chair', 'bed', 'tent'] as const;
export type Place = (typeof PLACES)[number];

export const POSITIONS = ['on', 'in', 'under', 'behind', 'next-to', 'in-front-of'] as const;
export type Position = (typeof POSITIONS)[number];

/** Only positions that are physically real and visually unmistakable for each prop. */
export const POSITIONS_FOR_PLACE: Readonly<Record<Place, readonly Position[]>> = {
  box: ['on', 'in', 'behind', 'next-to', 'in-front-of'],
  table: ['on', 'under', 'behind', 'next-to', 'in-front-of'],
  chair: ['on', 'under', 'behind', 'next-to', 'in-front-of'],
  bed: ['on', 'under', 'behind', 'next-to'],
  tent: ['on', 'in', 'behind', 'next-to', 'in-front-of'],
};

interface Tier {
  readonly spots: number;
  readonly places: readonly Place[];
  readonly preps: readonly Position[];
}

const TIERS: readonly Tier[] = [
  { spots: 2, places: ['box', 'table', 'chair'], preps: ['on', 'under', 'next-to'] },
  { spots: 3, places: ['box', 'table', 'chair', 'bed'], preps: ['on', 'in', 'under', 'behind', 'next-to'] },
  { spots: 3, places: PLACES, preps: ['on', 'in', 'under', 'behind', 'next-to'] },
  { spots: 4, places: PLACES, preps: POSITIONS },
  { spots: 4, places: PLACES, preps: ['under', 'behind', 'next-to', 'in-front-of', 'in', 'on'] },
  { spots: 5, places: ['box', 'table', 'chair', 'tent'], preps: POSITIONS },
];

export const MAX_DIFFICULTY = TIERS.length;

export interface WhereIsItLevel {
  readonly critter: Critter;
  readonly place: Place;
  /** The target position the child must place the critter in. */
  readonly prep: Position;
  /** All drop spots shown around the prop in screen order, always including `prep`. */
  readonly spots: readonly Position[];
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`Where is it has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  return tier;
}

/** Pure: same seed and difficulty give the same scene and target spot. */
export function generateLevel(seed: number, difficulty: number, _band: Band): WhereIsItLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);

  // Pick a place that has at least `tier.spots` valid positions within the tier's allowed preps.
  const eligiblePlaces = tier.places.filter(
    (place) => POSITIONS_FOR_PLACE[place].filter((pos) => tier.preps.includes(pos)).length >= tier.spots,
  );
  const place = random.pick(eligiblePlaces);
  const available = POSITIONS_FOR_PLACE[place].filter((pos) => tier.preps.includes(pos));
  const prep = random.pick(available);
  const distractors = random.sample(
    available.filter((pos) => pos !== prep),
    tier.spots - 1,
  );
  // Stable order along POSITIONS so targets appear cleanly left/top to right/bottom for keyboard tabbing.
  const spots = POSITIONS.filter((pos) => pos === prep || distractors.includes(pos));
  const critter = random.pick(CRITTERS);
  return { critter, place, prep, spots };
}
