import { describe, expect, it } from 'vitest';
import { strings as emojiNames } from '../../../../core/strings/shared/emoji.ts';
import { ANIMALS, HOME_NEEDS, HOMES, isWrongNeed, livesIn } from './homes.ts';

describe('the animal homes table', () => {
  it('names every animal with a bundled picture and its spoken name, once each', () => {
    for (const animal of ANIMALS) expect(emojiNames[animal.id], animal.id).toBeDefined();
    expect(new Set(ANIMALS.map((animal) => animal.id)).size).toBe(ANIMALS.length);
  });

  it('gives every home a familiar animal and a need picture', () => {
    for (const home of HOMES) {
      expect(
        ANIMALS.some((animal) => animal.home === home && animal.familiar),
        home,
      ).toBe(true);
      expect(emojiNames[HOME_NEEDS[home].emoji], home).toBeDefined();
    }
  });

  it('does not put a rabbit in a burrow because cottontails do not dig burrows', () => {
    const ids: readonly string[] = ANIMALS.map((animal) => animal.id);
    expect(ids).not.toContain('rabbit');
    expect(ANIMALS.filter((animal) => animal.home === 'burrow').map((animal) => animal.id)).toEqual(['worm', 'fox']);
  });

  it("never lists an animal's own home again among its other homes", () => {
    for (const animal of ANIMALS) {
      expect(animal.alsoLives, animal.id).not.toContain(animal.home);
      expect(new Set(animal.alsoLives).size, animal.id).toBe(animal.alsoLives.length);
    }
  });

  it('knows where an animal lives', () => {
    const bear = ANIMALS.find((animal) => animal.id === 'bear');
    if (bear === undefined) throw new Error('The table has a bear.');
    expect(livesIn(bear, 'cave')).toBe(true);
    expect(livesIn(bear, 'tree')).toBe(true);
    expect(livesIn(bear, 'ocean')).toBe(false);
  });
});

function animalNamed(id: string) {
  const found = ANIMALS.find((each) => each.id === id);
  if (found === undefined) throw new Error(`No animal ${id}.`);
  return found;
}

describe('isWrongNeed', () => {
  it('never calls a true need wrong', () => {
    expect(isWrongNeed(animalNamed('frog'), 'web')).toBe(false);
    expect(isWrongNeed(animalNamed('fox'), 'cave')).toBe(false);
    expect(isWrongNeed(animalNamed('cow'), 'nest')).toBe(false);
    expect(isWrongNeed(animalNamed('cow'), 'cave')).toBe(false);
    expect(isWrongNeed(animalNamed('whale'), 'ice')).toBe(false);
    expect(isWrongNeed(animalNamed('frog'), 'desert')).toBe(true);
  });

  it('leaves every animal enough wrong answers for the hardest level', () => {
    for (const each of ANIMALS) {
      expect(HOMES.filter((home) => isWrongNeed(each, home)).length, each.id).toBeGreaterThanOrEqual(3);
    }
  });
});
