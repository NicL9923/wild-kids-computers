import { describe, expect, it } from 'vitest';
import { BANDS } from '../../../../core/bands.ts';
import activity from './activity.ts';
import { CARD_COUNTS, CARDS, generateLevel, isSafeChoice, kindOf } from './level.ts';

describe('mine-yours-ask-first level generator', () => {
  it('is deterministic for a seed, difficulty, and band', () => {
    if (activity.kind !== 'rounds') throw new Error('mine-yours-ask-first is a rounds activity');
    for (const band of activity.bands) {
      const range = activity.difficulty[band];
      if (range === undefined) continue;
      for (const difficulty of [range.min, range.max]) {
        expect(generateLevel(42, difficulty, band)).toEqual(generateLevel(42, difficulty, band));
      }
    }
  });

  it('always includes share, ask, and keep cards without duplicates across seeds', () => {
    if (activity.kind !== 'rounds') throw new Error('mine-yours-ask-first is a rounds activity');
    for (const band of activity.bands) {
      const range = activity.difficulty[band];
      if (range === undefined) continue;
      for (let difficulty = range.min; difficulty <= range.max; difficulty += 1) {
        const expectedCount = CARD_COUNTS[difficulty - 1];
        for (let seed = 1; seed <= 30; seed += 1) {
          const level = generateLevel(seed, difficulty, band);
          expect(level.cards).toHaveLength(expectedCount ?? 3);
          expect(new Set(level.cards).size).toBe(level.cards.length);
          const kinds = new Set(level.cards.map(kindOf));
          expect(kinds).toEqual(new Set(['share', 'ask', 'keep']));
          expect(level.showCopyStep).toBe(band === 'band-9-12');
        }
      }
    }
  });

  it('never marks caution wrong, and blocks sharing private or other people items', () => {
    expect(isSafeChoice('fox-painting', 'share')).toBe(true);
    expect(isSafeChoice('fox-painting', 'ask')).toBe(true);
    expect(isSafeChoice('fox-painting', 'keep')).toBe(true);
    expect(isSafeChoice('sam-drawing', 'share')).toBe(false);
    expect(isSafeChoice('sam-drawing', 'ask')).toBe(true);
    expect(isSafeChoice('sam-drawing', 'keep')).toBe(true);
    expect(isSafeChoice('house-number-photo', 'share')).toBe(false);
    expect(isSafeChoice('house-number-photo', 'ask')).toBe(false);
    expect(isSafeChoice('house-number-photo', 'keep')).toBe(true);
    expect(CARDS.length).toBeGreaterThanOrEqual(12);
    expect(BANDS).toContain('band-6-8');
  });
});
