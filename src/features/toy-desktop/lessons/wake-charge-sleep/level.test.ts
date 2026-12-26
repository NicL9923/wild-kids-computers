import { describe, expect, it } from 'vitest';
import activity from './activity.ts';
import { generateLevel } from './level.ts';

describe('wake-charge-sleep level', () => {
  it('stays deterministic for the same seed', () => {
    if (activity.kind !== 'rounds') throw new Error('expected rounds activity');
    for (const band of activity.bands) {
      const range = activity.difficulty[band];
      if (range === undefined) continue;
      for (const difficulty of [range.min, range.max]) {
        expect(generateLevel(42, difficulty, band)).toEqual(generateLevel(42, difficulty, band));
      }
    }
  });

  it('keeps the easiest band-3-5 rounds to sleep only', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const easy = generateLevel(seed, 1, 'band-3-5');
      expect(easy.offerShutDown).toBe(false);
      expect(easy.finalAction).toBe('sleep');
      const next = generateLevel(seed, 2, 'band-3-5');
      expect(next.offerShutDown).toBe(false);
      expect(next.finalAction).toBe('sleep');
    }
  });

  it('offers both sleep and shut down for band-6-8 across seeds', () => {
    const actions = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const level = generateLevel(seed, 3, 'band-6-8');
      expect(level.offerShutDown).toBe(true);
      actions.add(level.finalAction);
    }
    expect(actions).toEqual(new Set(['sleep', 'shut-down']));
  });
});
