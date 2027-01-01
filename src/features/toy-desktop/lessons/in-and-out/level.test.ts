import { describe, expect, it } from 'vitest';
import activity from './activity.ts';
import { generateLevel, PART_DIRECTION } from './level.ts';

describe('in-and-out level', () => {
  it('stays deterministic for the same seed', () => {
    if (activity.kind !== 'rounds') throw new Error('expected rounds activity');
    const range = activity.difficulty['band-6-8'];
    if (range === undefined) throw new Error('missing band-6-8 range');
    for (const difficulty of [range.min, range.max]) {
      expect(generateLevel(19, difficulty, 'band-6-8')).toEqual(generateLevel(19, difficulty, 'band-6-8'));
    }
  });

  it('keeps the warmup answer in the choices exactly once', () => {
    for (let difficulty = 1; difficulty <= 5; difficulty += 1) {
      for (let seed = 1; seed <= 25; seed += 1) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        expect(level.warmup.choices.filter((choice) => choice === level.warmup.answer)).toHaveLength(1);
        expect(new Set(level.warmup.choices).size).toBe(3);
      }
    }
  });

  it('includes touch-screen only at the top level and labels every part accurately', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      for (let difficulty = 1; difficulty <= 4; difficulty += 1) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        expect(level.includeBoth).toBe(false);
        expect(level.cards.some((card) => card.id === 'touch-screen')).toBe(false);
      }
      const top = generateLevel(seed, 5, 'band-6-8');
      expect(top.includeBoth).toBe(true);
      expect(top.cards.some((card) => card.id === 'touch-screen' && card.answer === 'both')).toBe(true);
      for (const card of top.cards) {
        expect(card.answer).toBe(PART_DIRECTION[card.id]);
      }
    }
  });

  it('generates unambiguous Find every way rounds on past levels 6 and 7', () => {
    for (const difficulty of [6, 7]) {
      for (let seed = 1; seed <= 25; seed += 1) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        expect(level.mode).toBe('find-every');
        expect(level.cards.some((card) => card.id === 'touch-screen')).toBe(false);
        const matches = level.cards.filter((card) => card.answer === level.targetDirection);
        const others = level.cards.filter((card) => card.answer !== level.targetDirection);
        expect(matches.length).toBeGreaterThanOrEqual(3);
        expect(others.length).toBeGreaterThanOrEqual(2);
        expect(new Set(level.cards.map((c) => c.id)).size).toBe(level.cards.length);
      }
    }
  });
});
