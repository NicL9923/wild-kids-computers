import { describe, expect, it } from 'vitest';
import { generateLevel, matchesShapeRule, MAX_DIFFICULTY, MAX_PAST_DIFFICULTY, SHAPE_SPECS } from './level.ts';

describe('four-sided-shapes level', () => {
  it('generates fair deterministic geometry rounds where wrong choices never match the rule', () => {
    for (let difficulty = 1; difficulty <= MAX_PAST_DIFFICULTY; difficulty += 1) {
      const rulesSeen = new Set<string>();
      for (let seed = 1; seed <= 40; seed += 1) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        expect(generateLevel(seed, difficulty, 'band-6-8')).toEqual(level);
        rulesSeen.add(level.rule);
        expect(new Set(level.items.map((item) => item.id)).size).toBe(level.items.length);
        expect(level.matchingIds.length).toBeGreaterThanOrEqual(2);
        const distractors = level.items.filter((item) => !level.matchingIds.includes(item.id));
        expect(distractors.length).toBeGreaterThanOrEqual(2);
        for (const id of level.matchingIds) {
          expect(matchesShapeRule(SHAPE_SPECS[id], level.rule)).toBe(true);
        }
        for (const other of distractors) {
          expect(matchesShapeRule(SHAPE_SPECS[other.id], level.rule)).toBe(false);
        }
      }
      expect(rulesSeen.size).toBeGreaterThanOrEqual(3);
    }
    expect(MAX_DIFFICULTY).toBe(6);
    expect(MAX_PAST_DIFFICULTY).toBe(8);
  });

  it.each([0, MAX_PAST_DIFFICULTY + 1, 1.5])('rejects invalid difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-6-8')).toThrow(/difficulty 1 to 8/);
  });
});
