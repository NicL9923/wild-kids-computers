import { describe, expect, it } from 'vitest';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { generateLevel } from './level.ts';

const CONTENT = asContentBand('band-13-17');
const LOOK = asLookBand('band-13-17');

describe('rent-a-place level generator', () => {
  it('generates exactly one risky clause across levels 1 to 5 and 30 seeds', () => {
    for (let difficulty = 1; difficulty <= 5; difficulty += 1) {
      for (let seed = 1; seed <= 30; seed += 1) {
        const level = generateLevel(seed, difficulty, CONTENT, LOOK);
        expect(level.clauses).toHaveLength(4);
        expect(new Set(level.clauses).size).toBe(4);
        const riskyInList = level.clauses.filter((c) => c.startsWith('risky-'));
        expect(riskyInList).toEqual([level.riskyClause]);
      }
    }
  });

  it('generates exact move-in and monthly cost choices at levels 2 to 5', () => {
    for (const difficulty of [2, 3, 4, 5]) {
      for (let seed = 1; seed <= 30; seed += 1) {
        const level = generateLevel(seed, difficulty, CONTENT, LOOK);
        expect(level.costAnswerCents).not.toBeNull();
        expect(level.costChoices).toHaveLength(4);
        expect(new Set(level.costChoices).size).toBe(4);
        expect(level.costChoices.filter((c) => c === level.costAnswerCents)).toHaveLength(1);
      }
    }
  });

  it('progresses from single tasks to two-step move-in and subtle lease checks', () => {
    expect(generateLevel(3, 1, CONTENT, LOOK).mode).toBe('clause-only');
    expect(generateLevel(3, 2, CONTENT, LOOK).mode).toBe('move-in-only');
    expect(generateLevel(3, 3, CONTENT, LOOK).mode).toBe('move-in-and-clause');
    expect(generateLevel(3, 4, CONTENT, LOOK).mode).toBe('monthly-and-clause');
    expect(['risky-auto-renew', 'risky-wire-sight-unseen']).toContain(generateLevel(3, 5, CONTENT, LOOK).riskyClause);
  });
});
