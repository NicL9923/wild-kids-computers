import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

/**
 * Read and find the picture: a short printed sentence (not read aloud unless the child asks or
 * misses twice) and 3 or 4 small scenes that differ by one word, so every word matters.
 */

export const LEVEL1_ANIMALS = ['cat', 'dog', 'pig', 'fox', 'bat'] as const satisfies readonly EmojiId[];
export const ALL_ANIMALS = [
  ...LEVEL1_ANIMALS,
  'frog',
  'duck',
  'crab',
  'goat',
  'owl',
] as const satisfies readonly EmojiId[];

type SceneAnimal = (typeof ALL_ANIMALS)[number];

export const LEVEL1_PLACES = ['bed', 'box', 'van'] as const satisfies readonly EmojiId[];
export const ALL_PLACES = [...LEVEL1_PLACES, 'tent', 'chair'] as const satisfies readonly EmojiId[];

export type ScenePlace = (typeof ALL_PLACES)[number];

export type Preposition = 'on' | 'in' | 'under' | 'next-to';
type AnimalSize = 'normal' | 'big' | 'little';

/** Only prepositions that look physically real and unmistakable for each place. */
export const PREPS_FOR_PLACE: Readonly<Record<ScenePlace, readonly Preposition[]>> = {
  bed: ['on', 'in', 'under'],
  van: ['on', 'in', 'next-to'],
  box: ['on', 'in', 'next-to'],
  tent: ['on', 'in', 'next-to'],
  chair: ['on', 'under', 'next-to'],
};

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

interface Tier {
  readonly animals: readonly SceneAnimal[];
  readonly places: readonly ScenePlace[];
  readonly choices: number;
  readonly useSize: boolean;
}

/** One entry per difficulty, 1 first. */
const TIERS: readonly Tier[] = [
  { animals: LEVEL1_ANIMALS, places: LEVEL1_PLACES, choices: 3, useSize: false },
  { animals: ALL_ANIMALS, places: ALL_PLACES, choices: 3, useSize: false },
  { animals: ALL_ANIMALS, places: ALL_PLACES, choices: 4, useSize: false },
  { animals: ALL_ANIMALS, places: ALL_PLACES, choices: 4, useSize: true },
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

/** Pure: the same seed and difficulty give the same round in every band. */
export function generateLevel(seed: number, difficulty: number, _band: Band): ReadAndFindThePictureLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);

  const animal = random.pick(tier.animals);
  const place = random.pick(tier.places);
  const prep = random.pick(PREPS_FOR_PLACE[place]);
  const size: AnimalSize = tier.useSize && random.next() < 0.6 ? random.pick(['big', 'little'] as const) : 'normal';
  const answer: Scene = { animal, prep, place, size };

  const chosen: Scene[] = [answer];
  const addUnique = (candidate: Scene) => {
    if (chosen.length < tier.choices && !chosen.some((each) => sameScene(each, candidate))) {
      chosen.push(candidate);
    }
  };

  // Always include a scene with a different preposition for the same animal and place.
  const otherPrep = random.pick(PREPS_FOR_PLACE[place].filter((each) => each !== prep));
  addUnique({ animal, prep: otherPrep, place, size });

  // When a size adjective is shown, flip big/little so reading the size word matters.
  if (size !== 'normal') {
    addUnique({ animal, prep, place, size: size === 'big' ? 'little' : 'big' });
  }

  // Different animal at the same prep and place.
  const otherAnimal = random.pick(tier.animals.filter((each) => each !== animal));
  const otherPlaceCandidates = tier.places.filter((each) => each !== place && PREPS_FOR_PLACE[each].includes(prep));
  const wrongAnimalScene: Scene = { animal: otherAnimal, prep, place, size };
  const wrongPlaceScene: Scene | null =
    otherPlaceCandidates.length > 0 ? { animal, prep, place: random.pick(otherPlaceCandidates), size } : null;

  if (tier.choices === 3 && size === 'normal') {
    addUnique(wrongPlaceScene !== null && random.next() < 0.5 ? wrongPlaceScene : wrongAnimalScene);
  } else {
    addUnique(wrongAnimalScene);
    if (wrongPlaceScene !== null) addUnique(wrongPlaceScene);
  }

  while (chosen.length < tier.choices) {
    const fallbackPlace = random.pick(tier.places);
    addUnique({
      animal: random.pick(tier.animals),
      prep: random.pick(PREPS_FOR_PLACE[fallbackPlace]),
      place: fallbackPlace,
      size,
    });
  }

  return { answer, choices: random.shuffle(chosen) };
}
