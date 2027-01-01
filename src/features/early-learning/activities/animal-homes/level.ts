import type { Band } from '../../../../core/bands.ts';
import { createRandom, type Random } from '../../../../core/activityKit/random.ts';
import { ANIMALS, HOMES, isWrongNeed, livesIn, type Animal, type Home } from './homes.ts';

/**
 * Animal homes: a few animals and a few homes. The child takes each animal to where it lives and
 * hears why it belongs there. From level 5 up, once every animal is home, the child also picks
 * what one of the animals needs in its habitat.
 */

interface Tier {
  readonly pairs: number;
  readonly familiarOnly: boolean;
  /** Number of choices for the follow-up "what does it need there?" question, or 0 for sort-only. */
  readonly needChoices: number;
}

/** One entry per difficulty, 1 first. Levels 7 and 8 are the `past` ceiling for growing children. */
const TIERS: readonly Tier[] = [
  { pairs: 2, familiarOnly: true, needChoices: 0 },
  { pairs: 3, familiarOnly: true, needChoices: 0 },
  { pairs: 3, familiarOnly: false, needChoices: 0 },
  { pairs: 4, familiarOnly: true, needChoices: 0 },
  { pairs: 4, familiarOnly: false, needChoices: 3 },
  { pairs: 5, familiarOnly: false, needChoices: 3 },
  { pairs: 5, familiarOnly: false, needChoices: 4 },
  { pairs: 5, familiarOnly: false, needChoices: 4 },
];

export const MAX_DIFFICULTY = 6;
export const MAX_PAST_DIFFICULTY = TIERS.length;

export interface NeedQuestion {
  readonly animal: Animal;
  /** The homes whose need labels appear as choices, in screen order. Exactly one is `answer`. */
  readonly choices: readonly Home[];
  readonly answer: Home;
}

export interface AnimalHomesLevel {
  /** The animals in screen order. */
  readonly animals: readonly Animal[];
  /**
   * The homes in screen order, one per animal. The animals are in any order at all, so an animal
   * is as likely over its own home as over any other, and position never gives the match away.
   */
  readonly homes: readonly Home[];
  /** Follow-up habitat need question once every animal is home, or null on sort-only tiers. */
  readonly need: NeedQuestion | null;
}

function tierFor(difficulty: number): Tier {
  const tier = TIERS[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`Animal homes has difficulty 1 to ${String(MAX_PAST_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  return tier;
}

/**
 * One animal per home, each fitting only its own home among `homes`, or null when some home has
 * no such animal. Animals are tried in random order.
 */
export function animalsFor(random: Random, homes: readonly Home[], familiarOnly: boolean): Animal[] | null {
  const chosen: Animal[] = [];
  for (const home of homes) {
    const fits = random
      .shuffle(ANIMALS)
      .find(
        (animal) =>
          animal.home === home &&
          (animal.familiar || !familiarOnly) &&
          homes.every((other) => other === home || !livesIn(animal, other)),
      );
    if (fits === undefined) return null;
    chosen.push(fits);
  }
  return chosen;
}

function needQuestionFor(random: Random, animals: readonly Animal[], choiceCount: number): NeedQuestion | null {
  if (choiceCount <= 0) return null;
  const animal = random.pick(animals);
  const wrongHomes = HOMES.filter((home) => isWrongNeed(animal, home));
  const distractors = random.sample(wrongHomes, choiceCount - 1);
  return {
    animal,
    choices: random.shuffle([animal.home, ...distractors]),
    answer: animal.home,
  };
}

const ATTEMPTS = 200;

/** Pure: the same seed and difficulty give the same round in every band. */
export function generateLevel(seed: number, difficulty: number, _band: Band): AnimalHomesLevel {
  const tier = tierFor(difficulty);
  const random = createRandom(seed);
  const allHomes = [...new Set(ANIMALS.map((animal) => animal.home))];
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const homes = random.sample(allHomes, tier.pairs);
    const animals = animalsFor(random, homes, tier.familiarOnly);
    if (animals === null) continue;
    const shuffled = random.shuffle(animals);
    return {
      animals: shuffled,
      homes,
      need: needQuestionFor(random, shuffled, tier.needChoices),
    };
  }
  throw new Error(`Animal homes found no fair round at difficulty ${String(difficulty)}.`);
}
