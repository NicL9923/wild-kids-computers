import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

/**
 * Read and find the picture: a short decodable printed sentence (not read aloud unless the child
 * asks or misses twice) and 3 or 4 scenes that never leak the answer by picture comparison.
 * - With 3 choices (levels 1-2): vary exactly ONE feature across all 3 scenes.
 * - With 4 choices (levels 3-4): build a 2 by 2 grid over TWO features.
 * Every tier uses only words decodable at its phonics step (plus learned sight exceptions).
 */

export const LEVEL1_ANIMALS = ['cat', 'dog', 'pig', 'fox', 'bat'] as const satisfies readonly EmojiId[];
export const LEVEL2_ANIMALS = [...LEVEL1_ANIMALS, 'frog', 'duck', 'crab'] as const satisfies readonly EmojiId[];
export const LEVEL3_ANIMALS = [...LEVEL2_ANIMALS, 'goat'] as const satisfies readonly EmojiId[];
export const ALL_ANIMALS = [...LEVEL3_ANIMALS, 'owl'] as const satisfies readonly EmojiId[];

type SceneAnimal = (typeof ALL_ANIMALS)[number];

export const LEVEL1_PLACES = ['bed', 'box', 'van'] as const satisfies readonly EmojiId[];
export const ALL_PLACES = [...LEVEL1_PLACES, 'tent'] as const satisfies readonly EmojiId[];

export type ScenePlace = (typeof ALL_PLACES)[number];

export type Preposition = 'on' | 'in' | 'next-to' | 'under';
type AnimalSize = 'normal' | 'big' | 'little';

/** Only prepositions that look physically real and unmistakable for each place. */
export const PREPS_FOR_PLACE: Readonly<Record<ScenePlace, readonly Preposition[]>> = {
  bed: ['on', 'in', 'next-to', 'under'],
  van: ['on', 'in', 'next-to'],
  box: ['on', 'in', 'next-to'],
  tent: ['on', 'in', 'next-to'],
};

const BASE_PREPS: readonly Preposition[] = ['on', 'in', 'next-to'];
const ALL_PREPS: readonly Preposition[] = ['on', 'in', 'next-to', 'under'];

export interface Scene {
  readonly animal: SceneAnimal;
  readonly prep: Preposition;
  readonly place: ScenePlace;
  readonly size: AnimalSize;
}

export function sceneKey(scene: Scene): string {
  return `${scene.size}-${scene.animal}-${scene.prep}-${scene.place}`;
}

export function sameScene(a: Scene, b: Scene): boolean {
  return a.animal === b.animal && a.prep === b.prep && a.place === b.place && a.size === b.size;
}

export interface Tier {
  readonly animals: readonly SceneAnimal[];
  readonly places: readonly ScenePlace[];
  readonly preps: readonly Preposition[];
  readonly phonicsStep: number;
  readonly choices: 3 | 4;
  readonly useSize: boolean;
}

/** One entry per difficulty, 1 first. */
export const TIERS: readonly Tier[] = [
  { animals: LEVEL1_ANIMALS, places: LEVEL1_PLACES, preps: BASE_PREPS, phonicsStep: 7, choices: 3, useSize: false },
  { animals: LEVEL2_ANIMALS, places: ALL_PLACES, preps: BASE_PREPS, phonicsStep: 8, choices: 3, useSize: false },
  { animals: LEVEL3_ANIMALS, places: ALL_PLACES, preps: BASE_PREPS, phonicsStep: 10, choices: 4, useSize: false },
  { animals: ALL_ANIMALS, places: ALL_PLACES, preps: ALL_PREPS, phonicsStep: 13, choices: 4, useSize: true },
];

export const MAX_DIFFICULTY = TIERS.length;

export interface ReadAndFindThePictureLevel {
  readonly answer: Scene;
  /** The scene choices in screen order; exactly one equals `answer`. */
  readonly choices: readonly Scene[];
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(
      `Read and find the picture has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  }
  return tier;
}

export function allowedPrepsFor(place: ScenePlace, tier: Pick<Tier, 'preps'>): Preposition[] {
  return PREPS_FOR_PLACE[place].filter((prep) => tier.preps.includes(prep));
}

function buildThreeChoices(random: ReturnType<typeof createRandom>, tier: Tier, answer: Scene): Scene[] {
  const preps = allowedPrepsFor(answer.place, tier);
  const placesForPrep = tier.places.filter((place) => allowedPrepsFor(place, tier).includes(answer.prep));
  const dimensions: ('prep' | 'animal' | 'place')[] = [];
  if (preps.length >= 3) dimensions.push('prep');
  if (tier.animals.length >= 3) dimensions.push('animal');
  if (placesForPrep.length >= 3) dimensions.push('place');

  const axis = random.pick(dimensions);
  switch (axis) {
    case 'prep': {
      const others = random.sample(
        preps.filter((each) => each !== answer.prep),
        2,
      );
      return [answer, ...others.map((prep): Scene => ({ ...answer, prep }))];
    }
    case 'animal': {
      const others = random.sample(
        tier.animals.filter((each) => each !== answer.animal),
        2,
      );
      return [answer, ...others.map((animal): Scene => ({ ...answer, animal }))];
    }
    case 'place': {
      const others = random.sample(
        placesForPrep.filter((each) => each !== answer.place),
        2,
      );
      return [answer, ...others.map((place): Scene => ({ ...answer, place }))];
    }
  }
}

function buildFourGridChoices(random: ReturnType<typeof createRandom>, tier: Tier, answer: Scene): Scene[] {
  const otherAnimal = random.pick(tier.animals.filter((each) => each !== answer.animal));
  const otherPrepCandidates = allowedPrepsFor(answer.place, tier).filter((each) => each !== answer.prep);
  const otherPrep = random.pick(otherPrepCandidates);
  const otherPlaceForAnswerPrep = tier.places.filter(
    (place) => place !== answer.place && allowedPrepsFor(place, tier).includes(answer.prep),
  );

  // When size is active (big/little), make size one axis of the 2x2 grid so reading the size word always matters.
  if (answer.size !== 'normal') {
    const otherSize: AnimalSize = answer.size === 'big' ? 'little' : 'big';
    const secondAxes: ('prep' | 'animal' | 'place')[] = ['prep', 'animal'];
    if (otherPlaceForAnswerPrep.length > 0) secondAxes.push('place');
    const second = random.pick(secondAxes);
    switch (second) {
      case 'prep':
        return [
          answer,
          { ...answer, prep: otherPrep },
          { ...answer, size: otherSize },
          { ...answer, prep: otherPrep, size: otherSize },
        ];
      case 'animal':
        return [
          answer,
          { ...answer, animal: otherAnimal },
          { ...answer, size: otherSize },
          { ...answer, animal: otherAnimal, size: otherSize },
        ];
      case 'place': {
        const otherPlace = random.pick(otherPlaceForAnswerPrep);
        return [
          answer,
          { ...answer, place: otherPlace },
          { ...answer, size: otherSize },
          { ...answer, place: otherPlace, size: otherSize },
        ];
      }
    }
  }

  // Otherwise pick any valid pair of axes for the 2x2 grid.
  type GridPair = 'animal-prep' | 'animal-place' | 'prep-place';
  const validPrepPlacePairs: { place: ScenePlace; prep: Preposition }[] = [];
  for (const place of otherPlaceForAnswerPrep) {
    const sharedOtherPreps = allowedPrepsFor(place, tier).filter(
      (prep) => prep !== answer.prep && allowedPrepsFor(answer.place, tier).includes(prep),
    );
    for (const prep of sharedOtherPreps) validPrepPlacePairs.push({ place, prep });
  }

  const pairs: GridPair[] = ['animal-prep'];
  if (otherPlaceForAnswerPrep.length > 0) pairs.push('animal-place');
  if (validPrepPlacePairs.length > 0) pairs.push('prep-place');

  const pair = random.pick(pairs);
  switch (pair) {
    case 'animal-prep':
      return [
        answer,
        { ...answer, prep: otherPrep },
        { ...answer, animal: otherAnimal },
        { ...answer, animal: otherAnimal, prep: otherPrep },
      ];
    case 'animal-place': {
      const otherPlace = random.pick(otherPlaceForAnswerPrep);
      return [
        answer,
        { ...answer, place: otherPlace },
        { ...answer, animal: otherAnimal },
        { ...answer, animal: otherAnimal, place: otherPlace },
      ];
    }
    case 'prep-place': {
      const picked = random.pick(validPrepPlacePairs);
      return [
        answer,
        { ...answer, prep: picked.prep },
        { ...answer, place: picked.place },
        { ...answer, place: picked.place, prep: picked.prep },
      ];
    }
  }
}

/** Pure: the same seed and difficulty give the same round in every band. */
export function generateLevel(seed: number, difficulty: number, _band: Band): ReadAndFindThePictureLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);

  const animal = random.pick(tier.animals);
  const place = random.pick(tier.places);
  const prep = random.pick(allowedPrepsFor(place, tier));
  const size: AnimalSize = tier.useSize && random.next() < 0.6 ? random.pick(['big', 'little'] as const) : 'normal';
  const answer: Scene = { animal, prep, place, size };

  const chosen =
    tier.choices === 3 ? buildThreeChoices(random, tier, answer) : buildFourGridChoices(random, tier, answer);

  return { answer, choices: random.shuffle(chosen) };
}
