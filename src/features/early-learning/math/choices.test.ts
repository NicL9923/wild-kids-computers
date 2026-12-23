import { describe, expect, it } from 'vitest';
import { createRandom } from '../../../core/activityKit/random.ts';
import { nearby, pickChoices } from './choices.ts';

/** How often the answer lands in each place of a row of `total`, over many seeds. */
function places(answer: number, total: number, pool: readonly number[]): number[] {
  const counts = Array.from({ length: total }, () => 0);
  for (let seed = 0; seed < 4000; seed += 1) {
    const place = pickChoices(createRandom(seed), answer, total, pool).indexOf(answer);
    counts[place] = (counts[place] ?? 0) + 1;
  }
  return counts.map((count) => count / 4000);
}

describe('nearby', () => {
  it('lists the numbers within the spread, leaving out the answer and anything out of range', () => {
    expect(nearby(5, 2, 0, 100)).toEqual([3, 4, 6, 7]);
    expect(nearby(1, 2, 1, 100)).toEqual([2, 3]);
    expect(nearby(3, 2, 1, 100)).toEqual([1, 2, 4, 5]);
    expect(nearby(99, 2, 0, 100)).toEqual([97, 98, 100]);
  });
});

describe('pickChoices', () => {
  it('offers the answer once among distinct choices, smallest first', () => {
    for (let seed = 0; seed < 100; seed += 1) {
      const choices = pickChoices(createRandom(seed), 6, 4, [6, 5, 7, 5], [8, 9, 6]);
      expect(choices.filter((choice) => choice === 6)).toHaveLength(1);
      expect(new Set(choices).size).toBe(4);
      expect(choices).toEqual(choices.toSorted((a, b) => a - b));
    }
  });

  it.each([2, 3, 4])('puts the answer in each of %i places alike when both sides have room', (total) => {
    for (const share of places(50, total, nearby(50, 3, 0, 100))) {
      expect(share).toBeGreaterThan(1 / total - 0.04);
      expect(share).toBeLessThan(1 / total + 0.04);
    }
  });

  it('leans only as far as the end of the numbers forces it', () => {
    // Nothing is smaller than 0, so the answer is always first.
    expect(places(0, 3, nearby(0, 3, 0, 100))).toEqual([1, 0, 0]);
    // Only 0 is smaller than 1, so the answer is never last.
    const [first = 0, second = 0, third] = places(1, 3, nearby(1, 3, 0, 100));
    expect(third).toBe(0);
    expect(first).toBeGreaterThan(0.25);
    expect(second).toBeGreaterThan(0.25);
    expect(places(100, 4, nearby(100, 3, 0, 100))).toEqual([0, 0, 0, 1]);
  });

  it('takes the first pool before the next on each side of the answer', () => {
    for (let seed = 0; seed < 100; seed += 1) {
      const choices = pickChoices(createRandom(seed), 10, 3, [9, 11], [7, 8, 12, 13]);
      const below = choices.filter((choice) => choice < 10);
      const above = choices.filter((choice) => choice > 10);
      // Each side that gets a place takes its first-pool number before anything farther.
      expect([below.length === 0 || below.includes(9), above.length === 0 || above.includes(11)]).toEqual([true, true]);
    }
  });

  it('fills from the next pool when the first runs out', () => {
    const seen = new Set<number>();
    for (let seed = 0; seed < 50; seed += 1) {
      const choices = pickChoices(createRandom(seed), 10, 3, [9], [1, 2]);
      expect(choices).toContain(9);
      for (const choice of choices) seen.add(choice);
    }
    expect([...seen].toSorted((a, b) => a - b)).toEqual([1, 2, 9, 10]);
  });

  it('refuses a row it cannot fill, naming the count', () => {
    expect(() => pickChoices(createRandom(1), 3, 4, [2, 3, 2], [3, 4, 2])).toThrow(
      '4 choices for 3 need 3 other numbers, found 2.',
    );
  });
});
