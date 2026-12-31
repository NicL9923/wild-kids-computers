import { describe, expect, it } from 'vitest';
import { BANDS } from '../../../../core/bands.ts';
import activity from './activity.ts';
import { CARDS, generateLevel, minCluesFor, verdictOf } from './level.ts';
import { strings } from './strings.ts';

describe('is-it-real level generator', () => {
  it('balances clear and conflicting cards with no odd-finger advice', () => {
    const clearCounts = { real: 0, 'made-up': 0, 'not-sure': 0 };
    const conflictCounts = { real: 0, 'made-up': 0, 'not-sure': 0 };
    for (const card of CARDS) {
      if (card.conflicting) conflictCounts[card.verdict] += 1;
      else clearCounts[card.verdict] += 1;
    }
    expect(clearCounts).toEqual({ real: 3, 'made-up': 3, 'not-sure': 3 });
    expect(conflictCounts).toEqual({ real: 1, 'made-up': 1, 'not-sure': 2 });

    for (const entry of Object.values(strings)) {
      expect(entry.text).not.toMatch(/odd finger|extra finger|look closely/i);
    }
  });

  it('brings in conflicting-clue cards for 9-12 from difficulty 4 through past level 7', () => {
    for (const difficulty of [4, 5, 6, 7]) {
      for (let seed = 1; seed <= 25; seed += 1) {
        const level = generateLevel(seed, difficulty, 'band-9-12');
        expect(
          level.cards.some((id) => minCluesFor(id) === 2),
          `d=${String(difficulty)} s=${String(seed)}`,
        ).toBe(true);
        expect(new Set(level.cards).size).toBe(level.cards.length);
      }
    }
  });

  it('produces valid non-repeating cards and includes not-sure from difficulty 2', () => {
    if (activity.kind !== 'rounds') throw new Error('is-it-real must be a rounds activity');
    const failures: string[] = [];
    for (const band of BANDS) {
      const range = activity.difficulty[band];
      if (range === undefined) continue;
      for (let difficulty = range.min; difficulty <= range.max; difficulty += 1) {
        for (let seed = 1; seed <= 40; seed += 1) {
          const level = generateLevel(seed, difficulty, band);
          if (level.cards.length < 1) failures.push(`${band}/${difficulty}/${seed}: empty`);
          if (new Set(level.cards).size !== level.cards.length) failures.push(`${band}/${difficulty}/${seed}: dup`);
          if (difficulty >= 2 && !level.cards.some((card) => verdictOf(card) === 'not-sure')) {
            failures.push(`${band}/${difficulty}/${seed}: missing not-sure`);
          }
          if (difficulty >= 3 && new Set(level.cards.map(verdictOf)).size !== 3) {
            failures.push(`${band}/${difficulty}/${seed}: missing verdict kind`);
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('does not leave the right answer in the same slot across seeds', () => {
    const firstVerdicts = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const level = generateLevel(seed, 3, 'band-9-12');
      const first = level.cards[0];
      if (first !== undefined) firstVerdicts.add(verdictOf(first));
    }
    expect(firstVerdicts).toEqual(new Set(['real', 'made-up', 'not-sure']));
  });
});
