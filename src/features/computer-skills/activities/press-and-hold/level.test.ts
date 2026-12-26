import { describe, expect, it } from 'vitest';
import { generateLevel, HOLD_STEPS } from './level.ts';

describe('press-and-hold generateLevel', () => {
  it('increases hold duration with difficulty and stays deterministic for a seed', () => {
    expect(HOLD_STEPS).toEqual([1000, 1400, 1800, 2200]);
    for (let difficulty = 1; difficulty <= HOLD_STEPS.length; difficulty += 1) {
      expect(generateLevel(12, difficulty, 'band-3-5')).toEqual(generateLevel(12, difficulty, 'band-3-5'));
      expect(generateLevel(12, difficulty, 'band-3-5').holdMs).toBe(HOLD_STEPS[difficulty - 1]);
    }
  });

  it('rejects out-of-range difficulties', () => {
    expect(() => generateLevel(1, 0, 'band-3-5')).toThrow(/difficulty 1 to 4/);
    expect(() => generateLevel(1, HOLD_STEPS.length + 1, 'band-3-5')).toThrow(/difficulty 1 to 4/);
  });
});
