import { describe, expect, it } from 'vitest';
import type { Random } from '../../../../core/activityKit/random.ts';
import { expectNoPositionTell } from '../../../../core/activityKit/testing/positionTell.ts';
import { ANIMALS, HOMES, livesIn } from './homes.ts';
import { animalsFor, generateLevel, MAX_DIFFICULTY, MAX_PAST_DIFFICULTY, type AnimalHomesLevel } from './level.ts';

const SEEDS = Array.from({ length: 300 }, (_, index) => index * 8_191 + 4);

/** What makes a round fair: each animal fits exactly one home on screen, its own. */
function problems(level: AnimalHomesLevel): string[] {
  const found: string[] = [];
  if (new Set(level.homes).size !== level.homes.length) found.push('a home repeats');
  if (new Set(level.animals.map((animal) => animal.id)).size !== level.animals.length) found.push('an animal repeats');
  if (level.animals.length !== level.homes.length) found.push('animals and homes differ in number');
  for (const animal of level.animals) {
    const fits = level.homes.filter((home) => livesIn(animal, home));
    if (fits.length !== 1 || fits[0] !== animal.home)
      found.push(`${animal.id} fits ${fits.join(' and ') || 'nothing'}`);
  }
  if (level.need !== null) {
    const { animal, choices, answer } = level.need;
    if (!level.animals.some((each) => each.id === animal.id)) found.push('need animal is not in round');
    if (answer !== animal.home) found.push('need answer does not match animal home');
    if (choices.filter((choice) => choice === answer).length !== 1) found.push('need answer is not offered once');
    if (new Set(choices).size !== choices.length) found.push('a need choice repeats');
    for (const choice of choices) {
      if (choice !== answer && livesIn(animal, choice)) {
        found.push(`need distractor ${choice} also fits ${animal.id}`);
      }
    }
  }
  return found;
}

describe('generateLevel', () => {
  // The design table: pairs, familiar-only flag, and number of need choices.
  it.each([
    [1, 2, true, 0],
    [2, 3, true, 0],
    [3, 3, false, 0],
    [4, 4, true, 0],
    [5, 4, false, 3],
    [6, 5, false, 3],
    [7, 5, false, 4],
    [8, 5, false, 4],
  ])(
    'at difficulty %i gives %i fair pairs, familiar only: %s, need choices: %i',
    (difficulty, pairs, familiarOnly, needChoices) => {
      let unfamiliar = 0;
      for (const seed of SEEDS) {
        const level = generateLevel(seed, difficulty, 'band-3-5');
        expect(problems(level), `seed ${String(seed)}`).toEqual([]);
        expect(level.animals).toHaveLength(pairs);
        expect(level.need?.choices.length ?? 0).toBe(needChoices);
        unfamiliar += level.animals.filter((animal) => !animal.familiar).length;
      }
      expect(unfamiliar === 0).toBe(familiarOnly);
    },
  );

  it.each([1, MAX_DIFFICULTY])('gives no home away by position at difficulty %i', (difficulty) => {
    const seeds = Array.from({ length: 600 }, (_, index) => index * 8_191 + 4);
    expectNoPositionTell(seeds, (seed) => {
      const level = generateLevel(seed, difficulty, 'band-6-8');
      return { positions: level.animals.map((animal) => level.homes.indexOf(animal.home)) };
    });
  });

  it('uses every home and every animal across the hardest rounds', () => {
    const levels = SEEDS.map((seed) => generateLevel(seed, MAX_DIFFICULTY, 'band-6-8'));
    expect(new Set(levels.flatMap((level) => level.homes)).size).toBe(HOMES.length);
    expect(new Set(levels.flatMap((level) => level.animals.map((animal) => animal.id))).size).toBe(ANIMALS.length);
  });

  it('repeats a round for the same seed and changes it for another', () => {
    expect(generateLevel(3, 4, 'band-3-5')).toEqual(generateLevel(3, 4, 'band-3-5'));
    expect(generateLevel(3, 4, 'band-3-5')).not.toEqual(generateLevel(4, 4, 'band-3-5'));
  });

  it.each([0, MAX_PAST_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-3-5')).toThrow(
      `Animal homes has difficulty 1 to 8, not ${String(difficulty)}.`,
    );
  });
});

describe('animalsFor', () => {
  const inOrder: Random = {
    next: () => 0,
    int: (min) => min,
    pick: (items) => {
      for (const item of items) return item;
      throw new RangeError('empty');
    },
    shuffle: (items) => [...items],
    sample: (items, count) => items.slice(0, count),
  };

  it('skips an animal that would also fit another home on screen', () => {
    // The bird also lives in trees, so with a tree on screen the nest takes the eagle... which also
    // lives in trees, so no animal is left for the nest.
    expect(animalsFor(inOrder, ['nest', 'tree'], false)).toBeNull();
    expect(animalsFor(inOrder, ['nest', 'ocean'], false)?.map((animal) => animal.id)).toEqual(['bird', 'whale']);
    // With a tree on screen the bee cannot come, and the hive has no other animal.
    expect(animalsFor(inOrder, ['hive', 'tree'], false)).toBeNull();
    // The duck also nests, so with a nest on screen the pond takes the frog.
    expect(animalsFor(inOrder, ['pond', 'nest'], false)?.map((animal) => animal.id)).toEqual(['frog', 'bird']);
  });

  it('keeps to familiar animals when asked', () => {
    expect(animalsFor(inOrder, ['ocean'], true)?.map((animal) => animal.id)).toEqual(['whale']);
    // Bear lives in cave/tree/burrow, so only bat fits cave when burrow is present.
    expect(animalsFor(inOrder, ['cave', 'burrow'], true)).toBeNull();
    expect(animalsFor(inOrder, ['cave', 'burrow'], false)?.map((animal) => animal.id)).toEqual(['bat', 'worm']);
  });
});
