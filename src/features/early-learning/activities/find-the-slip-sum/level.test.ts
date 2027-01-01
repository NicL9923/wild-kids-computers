import { describe, expect, it } from 'vitest';
import { validateFindTheSlipPuzzle } from '../../../../core/activityKit/deeper/findTheSlip.ts';
import { evalEquation, generateLevel, MAX_DIFFICULTY, MAX_PAST_DIFFICULTY } from './level.ts';

describe('find-the-slip-sum level', () => {
  it('generates arithmetically verified worked sums with exactly one slip and never-true distractors', () => {
    for (let difficulty = 1; difficulty <= MAX_PAST_DIFFICULTY; difficulty += 1) {
      const headings = new Set<string>();
      for (let seed = 1; seed <= 40; seed += 1) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        expect(generateLevel(seed, difficulty, 'band-6-8')).toEqual(level);
        headings.add(level.heading);
        expect(validateFindTheSlipPuzzle(level.puzzle)).toEqual([]);

        let falseCount = 0;
        for (const step of level.puzzle.steps) {
          const shown = step.meta?.shown;
          const fixed = step.meta?.fixed;
          if (shown === undefined || fixed === undefined) throw new Error('Missing step meta');
          expect(evalEquation(fixed)).toBe(fixed.result);
          const isSlip = step.id === level.puzzle.slipStepId;
          expect(evalEquation(shown) === shown.result).toBe(!isSlip);
          if (isSlip) falseCount += 1;
        }
        expect(falseCount).toBe(1);

        const fixResults = new Set<number>();
        for (const fix of level.puzzle.fixes) {
          const eq = fix.meta?.equation;
          if (eq === undefined) throw new Error('Missing fix meta');
          fixResults.add(eq.result);
          expect(evalEquation(eq) === eq.result).toBe(fix.id === level.puzzle.correctFixId);
        }
        expect(fixResults.size).toBe(3);
      }
      expect(headings.size).toBeGreaterThanOrEqual(3);
    }
    expect(MAX_DIFFICULTY).toBe(6);
    expect(MAX_PAST_DIFFICULTY).toBe(8);
  });

  it.each([0, MAX_PAST_DIFFICULTY + 1, 1.5])('rejects invalid difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-6-8')).toThrow(/difficulty 1 to 8/);
  });
});
