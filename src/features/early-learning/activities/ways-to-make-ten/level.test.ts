import { describe, expect, it } from 'vitest';
import { generateLevel, MAX_DIFFICULTY, MAX_PAST_DIFFICULTY, pairsForTarget } from './level.ts';

describe('ways-to-make-ten level', () => {
  it('finds all distinct unordered pairs for 10 from 1..9', () => {
    const pairs = pairsForTarget(10, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(pairs.map((p) => p.key)).toEqual(['1+9', '2+8', '3+7', '4+6', '5+5']);
  });

  it('generates solvable deterministic rounds at every difficulty from 1 to past ceiling', () => {
    for (let difficulty = 1; difficulty <= MAX_PAST_DIFFICULTY; difficulty += 1) {
      const targets = new Set<number>();
      for (let seed = 1; seed <= 40; seed += 1) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        expect(generateLevel(seed, difficulty, 'band-6-8')).toEqual(level);
        targets.add(level.target);
        expect(level.expectedPairs.length).toBeGreaterThanOrEqual(2);
        expect(level.cards.length).toBeLessThanOrEqual(11);
        for (const pair of level.expectedPairs) {
          expect(pair.a + pair.b).toBe(level.target);
          expect(pair.a).toBeLessThanOrEqual(pair.b);
          expect(level.cards).toContain(pair.a);
          expect(level.cards).toContain(pair.b);
        }
        // Every pair of cards not in expectedPairs must not sum to target.
        const expectedKeys = new Set(level.expectedPairs.map((p) => p.key));
        for (const a of level.cards) {
          for (const b of level.cards) {
            if (a > b) continue;
            const key = `${String(a)}+${String(b)}`;
            expect(expectedKeys.has(key)).toBe(a + b === level.target);
          }
        }
      }
      expect(targets.size).toBe(3);
    }
    expect(MAX_DIFFICULTY).toBe(6);
    expect(MAX_PAST_DIFFICULTY).toBe(8);
  });

  it.each([0, MAX_PAST_DIFFICULTY + 1, 1.5])('rejects invalid difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-6-8')).toThrow(/difficulty 1 to 8/);
  });
});
