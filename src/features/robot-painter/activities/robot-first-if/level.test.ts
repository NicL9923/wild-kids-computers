import { describe, expect, it } from 'vitest';
import { runChoicePuzzle } from '../../engine/choices.ts';
import { draft as d } from '../../engine/program.ts';
import { checkFit } from '../../engine/toolbox.ts';
import { buildProgram } from '../../engine/validate.ts';
import { generateLevel, steps } from './level.ts';

describe('robot-first-if levels', () => {
  it('orders every step 1..N and uses only arrow-based blocks (no turtle angles)', () => {
    expect(steps.map((step) => step.order)).toEqual(steps.map((_, i) => i + 1));
    for (const step of steps) {
      expect(step.toolbox.some((item) => item.kind === 'turn' || item.kind === 'forward')).toBe(false);
    }
  });

  it('proves every puzzle solvable by its reference solution and unsolved by an empty program', () => {
    const empty = buildProgram([]);
    for (const [index, step] of steps.entries()) {
      expect(generateLevel(0, index)).toBe(step);
      expect(checkFit(step.solution, step.toolbox, step.blockLimit)).toEqual([]);
      expect(runChoicePuzzle(step, step.solution).solved).toBe(true);
      expect(runChoicePuzzle(step, empty).solved).toBe(false);
    }
  });

  it('rejects out-of-range step indices', () => {
    expect(() => generateLevel(0, -1)).toThrow(RangeError);
    expect(() => generateLevel(0, steps.length)).toThrow(RangeError);
  });

  it('rejects the if-free bypass on repeatAroundRock', () => {
    const puzzle = steps.find((step) => step.id === 'repeatAroundRock');
    if (puzzle === undefined) throw new Error('Missing repeatAroundRock');
    expect(runChoicePuzzle(puzzle, buildProgram([d.up(), d.repeat(3, [d.right()])])).solved).toBe(false);
    expect(runChoicePuzzle(puzzle, buildProgram([d.up(), d.repeat(4, [d.right()])])).solved).toBe(false);
  });
});
