import { describe, expect, it } from 'vitest';
import { createRandom } from '../../core/activityKit/random.ts';
import { offer, tierAt } from './offer.ts';

const POOL = ['head', 'hand', 'foot', 'tummy'] as const;

describe('offer', () => {
  it('shows the answer once, and nothing from outside the pool', () => {
    for (let seed = 0; seed < 40; seed += 1) {
      const random = createRandom(seed);
      const answer = random.pick(POOL);
      const choices = offer(createRandom(seed + 100), answer, POOL, 3);
      expect(choices).toHaveLength(3);
      expect(choices.filter((choice) => choice === answer)).toHaveLength(1);
      expect(choices.every((choice) => (POOL as readonly string[]).includes(choice))).toBe(true);
      expect(new Set(choices).size).toBe(choices.length);
    }
  });

  it('does not leave the answer in one place for every seed', () => {
    const indexes = new Set<number>();
    for (let seed = 0; seed < 30; seed += 1) {
      const choices = offer(createRandom(seed), 'head', POOL, 3);
      indexes.add(choices.indexOf('head'));
    }
    expect(indexes.size).toBeGreaterThan(1);
  });

  it('throws when the row cannot be filled', () => {
    expect(() => offer(createRandom(1), 'head', POOL, 1)).toThrow(/at least 2/);
    expect(() => offer(createRandom(1), 'nose', POOL, 2)).toThrow(/not in the pool/);
    expect(() => offer(createRandom(1), 'head', ['head'], 2)).toThrow(/other choices/);
  });
});

describe('tierAt', () => {
  const tiers = ['a', 'b'] as const;

  it('uses 1 for the first tier', () => {
    expect(tierAt(tiers, 1, 'Sample')).toBe('a');
    expect(tierAt(tiers, 2, 'Sample')).toBe('b');
  });

  it('rejects a difficulty this activity does not have', () => {
    expect(() => tierAt(tiers, 0, 'Sample')).toThrow(/Sample has difficulty 1 to 2, not 0/);
    expect(() => tierAt(tiers, 3, 'Sample')).toThrow(/not 3/);
  });
});
