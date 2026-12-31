import { describe, expect, it } from 'vitest';
import { generateLevel, INVESTIGATIONS, sortRowsHighToLow } from './level.ts';

const sig68 = (d: number) => {
  const l = generateLevel(11, d, 'band-6-8');
  return l.mode === 'meadow' ? `${l.mode}:${String(l.categories.length)}:${l.question}` : l.mode;
};

const sig912 = (d: number) => {
  const l = generateLevel(11, d, 'band-9-12');
  return l.mode === 'table' ? `${l.mode}:${String(l.categories.length)}:${l.question}` : l.mode;
};

describe('count-it-and-chart-it', () => {
  it('makes every difficulty level genuinely distinct in both bands (fix 11)', () => {
    expect([1, 2, 3, 4, 5, 6].map(sig68)).toEqual([
      'meadow:3:most',
      'meadow:4:fewest',
      'meadow:4:how-many-more',
      'weather-week',
      'scaled-bars',
      'weather-months',
    ]);

    expect([1, 2, 3, 4, 5, 6, 7, 8].map(sig912)).toEqual([
      'table:3:most',
      'table:4:fewest',
      'table:4:how-many-more',
      'scaled-bars',
      'weather-months',
      'investigate',
      'investigate',
      'investigate',
    ]);
  });

  it('generates solvable meadow levels (L1-L3) for ages 6 to 8', () => {
    for (const difficulty of [1, 2]) {
      for (let seed = 1; seed <= 30; seed++) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        expect(generateLevel(seed, difficulty, 'band-6-8')).toEqual(level);
        if (level.mode !== 'meadow') throw new Error(`Expected meadow at 6-8 L${String(difficulty)}`);
        const counts = level.categories.map((c) => c.count);
        expect(new Set(counts).size).toBe(counts.length);
        const total = counts.reduce((sum, n) => sum + n, 0);
        expect(level.meadowItems).toHaveLength(total);
        const coords = new Set(level.meadowItems.map((item) => `${String(item.x)},${String(item.y)}`));
        expect(coords.size).toBe(level.meadowItems.length);
        const ordered = sortRowsHighToLow(level.categories);
        const expected = level.question === 'most' ? ordered[0]?.id : ordered[ordered.length - 1]?.id;
        expect(level.answer).toBe(expected);
      }
    }

    for (let seed = 1; seed <= 30; seed++) {
      const level = generateLevel(seed, 3, 'band-6-8');
      if (level.mode !== 'meadow') throw new Error('Expected meadow at 6-8 L3');
      expect(level.question).toBe('how-many-more');
      expect(level.numberChoices).toHaveLength(3);
      expect(new Set(level.numberChoices).size).toBe(3);
      expect(level.numberChoices).toContain(level.answer);
    }
  });

  it('generates meadow weather week (6-8 L4) and weather months (6-8 L6, 9-12 L5)', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const week = generateLevel(seed, 4, 'band-6-8');
      if (week.mode !== 'weather-week') throw new Error('Expected weather-week');
      expect(week.days).toHaveLength(7);
      const total = week.categories.reduce((sum, c) => sum + c.count, 0);
      expect(total).toBe(7);

      const m68 = generateLevel(seed, 6, 'band-6-8');
      if (m68.mode !== 'weather-months') throw new Error('Expected weather-months at 6-8 L6');
      expect(m68.months).toHaveLength(4);
      expect(new Set(m68.months.map((m) => m.count)).size).toBe(4);
      const top68 = [...m68.months].toSorted((a, b) => b.count - a.count)[0];
      expect(m68.answer).toBe(top68?.month);

      const m912 = generateLevel(seed, 5, 'band-9-12');
      if (m912.mode !== 'weather-months') throw new Error('Expected weather-months at 9-12 L5');
      expect([2, 5]).toContain(m912.scale);
      for (const m of m912.months) expect(m.count % m912.scale).toBe(0);
    }
  });

  it('generates scaled bar charts counting by 2, 5, or 10 with unique plausible choices', () => {
    const seenScales = new Set<number>();
    for (const [band, diff] of [
      ['band-6-8', 5],
      ['band-9-12', 4],
    ] as const) {
      for (let seed = 1; seed <= 40; seed++) {
        const level = generateLevel(seed, diff, band);
        if (level.mode !== 'scaled-bars') throw new Error('Expected scaled-bars');
        seenScales.add(level.scale);
        expect(level.categories).toHaveLength(4);
        for (const cat of level.categories) {
          expect(cat.count % level.scale).toBe(0);
          expect(cat.count).toBeLessThanOrEqual(level.maxTick);
        }
        const [a, b] = level.comparePair;
        const ca = level.categories.find((c) => c.id === a)?.count ?? 0;
        const cb = level.categories.find((c) => c.id === b)?.count ?? 0;
        expect(level.answer).toBe(ca - cb);
        expect(level.answer).toBeGreaterThan(0);
        expect(level.numberChoices).toHaveLength(3);
        expect(new Set(level.numberChoices).size).toBe(3);
        expect(level.numberChoices).toContain(level.answer);
      }
    }
    expect(seenScales).toEqual(new Set([2, 5, 10]));
  });

  it('generates table levels (9-12 L1-L3) and data investigations (9-12 L6-L8)', () => {
    for (const difficulty of [1, 2, 3]) {
      const level = generateLevel(12, difficulty, 'band-9-12');
      if (level.mode !== 'table') throw new Error('Expected table');
      expect(level.categories).toHaveLength(difficulty === 1 ? 3 : 4);
      expect(new Set(level.categories.map((c) => c.count)).size).toBe(level.categories.length);
    }

    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const inv = generateLevel(seed, 7, 'band-9-12');
      if (inv.mode !== 'investigate') throw new Error('Expected investigate');
      seen.add(inv.scenarioId);
      const sum = inv.rows.reduce((acc, r) => acc + r.cleanValue, 0);
      expect(inv.total).toBe(sum);
      expect(inv.questionChoices).toContain(inv.rightQuestion);
      expect(inv.claimChoices).toContain(inv.rightClaim);
      expect(new Set(inv.questionChoices).size).toBe(3);
      expect(new Set(inv.claimChoices).size).toBe(3);
      const badRows = inv.rows.filter((r) => r.issue !== 'ok');
      expect(badRows).toHaveLength(1);
      expect(badRows[0]?.id).toBe(inv.badRowId);
    }
    expect(seen.size).toBe(INVESTIGATIONS.length);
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
