import { describe, expect, it } from 'vitest';
import { generateLevel } from './level.ts';

describe('mixed-set level', () => {
  it('returns the deterministic seed descriptor for difficulty 1', () => {
    expect(generateLevel(42, 1, 'band-6-8')).toEqual({ seed: 42 });
    expect(generateLevel(42, 1, 'band-9-12')).toEqual({ seed: 42 });
    expect(generateLevel(100, 1, 'band-6-8')).not.toEqual(generateLevel(101, 1, 'band-6-8'));
  });

  it.each([0, 2, 1.5])('rejects invalid difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-6-8')).toThrow(/difficulty 1/);
  });
});
