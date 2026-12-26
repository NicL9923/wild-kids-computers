import { describe, expect, it } from 'vitest';
import { BUTTON_STEPS, generateLevel } from './level.ts';

describe('shell-buttons generateLevel', () => {
  it('always offers two different pretend friends and valid hint counts', () => {
    expect(BUTTON_STEPS).toEqual(['replay', 'sound-off', 'sound-on', 'next', 'exit']);
    for (let difficulty = 1; difficulty <= 2; difficulty += 1) {
      for (let seed = 1; seed <= 30; seed += 1) {
        const level = generateLevel(seed, difficulty, 'band-3-5');
        expect(level.friend).not.toBe(level.secondFriend);
        expect(level.wrongBeforeHint).toBe(difficulty);
      }
    }
  });

  it('rejects out-of-range difficulties', () => {
    expect(() => generateLevel(1, 0, 'band-3-5')).toThrow(/difficulty 1 to 2/);
    expect(() => generateLevel(1, 3, 'band-3-5')).toThrow(/difficulty 1 to 2/);
  });
});
