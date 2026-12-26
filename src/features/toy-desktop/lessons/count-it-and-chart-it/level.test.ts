import { describe, expect, it } from 'vitest';
import { generateLevel, sortRowsHighToLow } from './level.ts';

describe('count-it-and-chart-it', () => {
  it('generates meadow levels with exact matching counts and unique answers for ages 6 to 8', () => {
    for (const difficulty of [1, 2, 3, 4]) {
      for (let seed = 1; seed <= 40; seed++) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        expect(generateLevel(seed, difficulty, 'band-6-8')).toEqual(level);
        expect(level.mode).toBe('meadow');

        const counts = level.categories.map((c) => c.count);
        expect(new Set(counts).size).toBe(counts.length);
        const total = counts.reduce((sum, n) => sum + n, 0);
        expect(level.meadowItems).toHaveLength(total);
        expect(total).toBeGreaterThanOrEqual(10);
        expect(total).toBeLessThanOrEqual(12);

        for (const cat of level.categories) {
          expect(level.meadowItems.filter((item) => item.id === cat.id)).toHaveLength(cat.count);
        }

        const ordered = sortRowsHighToLow(level.categories);
        const expected = level.question === 'most' ? ordered[0]?.id : ordered[ordered.length - 1]?.id;
        expect(level.answer).toBe(expected);

        const coords = new Set(level.meadowItems.map((item) => `${item.x},${item.y}`));
        expect(coords.size).toBe(level.meadowItems.length);
      }
    }
  });

  it('generates table levels with strictly distinct counts for ages 9 to 12', () => {
    for (const difficulty of [1, 2, 3, 4]) {
      for (let seed = 1; seed <= 40; seed++) {
        const level = generateLevel(seed, difficulty, 'band-9-12');
        expect(level.mode).toBe('table');
        expect(level.categories).toHaveLength(4);
        const counts = level.categories.map((c) => c.count);
        expect(new Set(counts).size).toBe(4);
        const ordered = sortRowsHighToLow(level.categories);
        const expected = level.question === 'most' ? ordered[0]?.id : ordered[ordered.length - 1]?.id;
        expect(level.answer).toBe(expected);
      }
    }
  });

  it('sorts rows high to low with deterministic id tie-breaks', () => {
    const sorted = sortRowsHighToLow([
      { id: 'duck', count: 2 },
      { id: 'frog', count: 5 },
      { id: 'bee', count: 2 },
    ]);
    expect(sorted.map((r) => r.id)).toEqual(['frog', 'bee', 'duck']);
  });
});
