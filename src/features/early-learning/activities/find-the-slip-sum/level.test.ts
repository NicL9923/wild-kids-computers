import { describe, expect, it } from 'vitest';
import { validateFindTheSlipPuzzle } from '../../../../core/activityKit/deeper/findTheSlip.ts';
import { evalEquation, formatEquation, generateLevel, MAX_DIFFICULTY, MAX_PAST_DIFFICULTY } from './level.ts';

function parseHeading(text: string): { left: number; op: '+' | '-' | '×'; right: number } {
  const match = /^(\d+) ([+\-×]) (\d+)$/.exec(text);
  if (match === null) throw new Error(`Bad heading: ${text}`);
  const op = match[2];
  if (op !== '+' && op !== '-' && op !== '×') throw new Error(`Bad op: ${String(op)}`);
  return { left: Number(match[1]), op, right: Number(match[3]) };
}

function parseEquation(text: string): { left: number; op: '+' | '-' | '×'; right: number; result: number } {
  const match = /^(\d+) ([+\-×]) (\d+) = (\d+)$/.exec(text);
  if (match === null) throw new Error(`Bad equation: ${text}`);
  const op = match[2];
  if (op !== '+' && op !== '-' && op !== '×') throw new Error(`Bad op: ${String(op)}`);
  return { left: Number(match[1]), op, right: Number(match[3]), result: Number(match[4]) };
}

describe('find-the-slip-sum level', () => {
  it('generates arithmetically verified worked sums where later printed steps follow the slip over 4,000 seeds', () => {
    for (let difficulty = 1; difficulty <= MAX_PAST_DIFFICULTY; difficulty += 1) {
      const headings = new Set<string>();
      for (let seed = 1; seed <= 20; seed += 1) {
        expect(generateLevel(seed, difficulty, 'band-6-8')).toEqual(generateLevel(seed, difficulty, 'band-6-8'));
      }
      for (let seed = 1; seed <= 500; seed += 1) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        headings.add(level.heading);
        expect(validateFindTheSlipPuzzle(level.puzzle)).toEqual([]);

        // Parse the printed strings as shown on screen.
        const heading = parseHeading(level.heading);
        const printedShown = level.puzzle.steps.map((step) => {
          const eq = step.meta?.shown;
          if (eq === undefined) throw new Error('Missing shown step meta');
          return parseEquation(formatEquation(eq));
        });
        const printedFixed = level.puzzle.steps.map((step) => {
          const eq = step.meta?.fixed;
          if (eq === undefined) throw new Error('Missing fixed step meta');
          return parseEquation(formatEquation(eq));
        });

        const [s0, s1, s2] = printedShown;
        const [f0, f1, f2] = printedFixed;
        if (s0 === undefined || s1 === undefined || s2 === undefined) throw new Error('Expected 3 shown steps');
        if (f0 === undefined || f1 === undefined || f2 === undefined) throw new Error('Expected 3 fixed steps');

        // Steps 0 and 1 decompose the printed heading cleanly.
        expect(s0.op).toBe(heading.op);
        expect(s1.op).toBe(heading.op);
        expect(s0.left + s1.left).toBe(heading.left);
        const rightMatchesHeading =
          heading.op === '×'
            ? s0.right === heading.right && s1.right === heading.right
            : s0.right + s1.right === heading.right;
        expect(rightMatchesHeading).toBe(true);

        // Step 2 on screen must follow from the results printed in steps 0 and 1 so the slip is
        // the only line that does not hold up.
        expect(s2.op).toBe('+');
        expect(s2.left).toBe(s0.result);
        expect(s2.right).toBe(s1.result);

        // Exactly one printed step is arithmetically false, and it is slipStepId.
        let falseCount = 0;
        for (const [index, step] of level.puzzle.steps.entries()) {
          const shown = printedShown[index];
          const fixed = printedFixed[index];
          if (shown === undefined || fixed === undefined) throw new Error('Missing parsed step');
          expect(evalEquation(fixed)).toBe(fixed.result);
          const isSlip = step.id === level.puzzle.slipStepId;
          expect(evalEquation(shown) === shown.result).toBe(!isSlip);
          if (isSlip) falseCount += 1;
        }
        expect(falseCount).toBe(1);

        // Fixed steps chain cleanly to the true value of the heading.
        expect(f2.left).toBe(f0.result);
        expect(f2.right).toBe(f1.result);
        expect(f2.result).toBe(evalEquation(heading));

        const printedFixes = new Set<string>();
        for (const fix of level.puzzle.fixes) {
          const eq = fix.meta?.equation;
          if (eq === undefined) throw new Error('Missing fix meta');
          const text = formatEquation(eq);
          printedFixes.add(text);
          const parsed = parseEquation(text);
          expect(evalEquation(parsed) === parsed.result).toBe(fix.id === level.puzzle.correctFixId);
        }
        expect(printedFixes.size).toBe(3);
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
