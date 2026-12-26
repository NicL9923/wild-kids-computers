import { describe, expect, it } from 'vitest';
import { countBlocks, toDraft, type BlockDraft } from './program.ts';
import { checkRun, runPuzzle } from './puzzle.ts';
import { generateRandomRobotPuzzle } from './randomPuzzle.ts';
import { checkFit } from './toolbox.ts';

function flatCount(blocks: readonly BlockDraft[]): number {
  return blocks.reduce((sum, block) => {
    if (block.kind === 'repeat') return sum + block.count * flatCount(block.body);
    return sum + 1;
  }, 0);
}

describe('generateRandomRobotPuzzle', () => {
  it('produces valid, solvable 2-to-4 arrow puzzles for band-3-5 across 200 seeds', () => {
    const signatures = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) {
      const difficulty = ((seed - 1) % 10) + 1;
      const puzzle = generateRandomRobotPuzzle(seed, difficulty, 'band-3-5');
      expect(checkFit(puzzle.solution, puzzle.toolbox, puzzle.blockLimit)).toEqual([]);
      expect(checkRun(puzzle, runPuzzle(puzzle, puzzle.solution))).toEqual({ solved: true });
      const blocks = countBlocks(puzzle.solution);
      expect(blocks).toBeGreaterThanOrEqual(2);
      expect(blocks).toBeLessThanOrEqual(4);
      signatures.add(JSON.stringify(puzzle.target));
    }
    expect(signatures.size).toBeGreaterThan(20);
  });

  it('produces valid repeat puzzles where the repeat block is required for band-6-8 across 200 seeds', () => {
    const signatures = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) {
      const difficulty = ((seed - 1) % 10) + 1;
      const puzzle = generateRandomRobotPuzzle(seed, difficulty, 'band-6-8');
      expect(checkFit(puzzle.solution, puzzle.toolbox, puzzle.blockLimit)).toEqual([]);
      expect(checkRun(puzzle, runPuzzle(puzzle, puzzle.solution))).toEqual({ solved: true });
      const draft = toDraft(puzzle.solution);
      expect(draft.blocks).toHaveLength(1);
      expect(draft.blocks[0]?.kind).toBe('repeat');
      expect(flatCount(draft.blocks)).toBeGreaterThan(puzzle.blockLimit);
      signatures.add(JSON.stringify(puzzle.target));
    }
    expect(signatures.size).toBeGreaterThan(10);
  });

  it('is deterministic for the same seed, difficulty, and band', () => {
    const a = generateRandomRobotPuzzle(42, 5, 'band-6-8');
    const b = generateRandomRobotPuzzle(42, 5, 'band-6-8');
    expect(a.target).toEqual(b.target);
    expect(toDraft(a.solution)).toEqual(toDraft(b.solution));
  });
});
