import { describe, expect, it } from 'vitest';
import { generateLevel, OLDER_STEPS, YOUNG_STEPS } from './level.ts';

describe('number-row generateLevel', () => {
  it('serves digits 1 to 5 only for ages 3 to 5 across all seeds', () => {
    for (let difficulty = 1; difficulty <= YOUNG_STEPS.length; difficulty += 1) {
      for (let seed = 1; seed <= 50; seed += 1) {
        const level = generateLevel(seed, difficulty, 'band-3-5');
        expect(level.digits.length).toBeGreaterThanOrEqual(2);
        expect(new Set(level.digits).size).toBe(level.digits.length);
        for (const digit of level.digits) {
          expect(digit).toBeGreaterThanOrEqual(1);
          expect(digit).toBeLessThanOrEqual(5);
        }
      }
    }
  });

  it('serves digits 0 to 9 for ages 6 to 8 across all seeds', () => {
    const seen = new Set<number>();
    for (let difficulty = 2; difficulty <= OLDER_STEPS.length; difficulty += 1) {
      for (let seed = 1; seed <= 50; seed += 1) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        expect(level.digits.length).toBeGreaterThanOrEqual(3);
        expect(new Set(level.digits).size).toBe(level.digits.length);
        for (const digit of level.digits) {
          expect(digit).toBeGreaterThanOrEqual(0);
          expect(digit).toBeLessThanOrEqual(9);
          seen.add(digit);
        }
      }
    }
    expect([...seen].toSorted((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('is deterministic for a given seed, difficulty, and band', () => {
    expect(generateLevel(42, 2, 'band-3-5')).toEqual(generateLevel(42, 2, 'band-3-5'));
    expect(generateLevel(42, 4, 'band-6-8')).toEqual(generateLevel(42, 4, 'band-6-8'));
  });

  it('rejects out-of-range difficulties', () => {
    expect(() => generateLevel(1, 0, 'band-3-5')).toThrow(/difficulty 1 to 3/);
    expect(() => generateLevel(1, 4, 'band-3-5')).toThrow(/difficulty 1 to 3/);
    expect(() => generateLevel(1, 7, 'band-6-8')).toThrow(/difficulty 1 to 6/);
  });
});
