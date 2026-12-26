import { describe, expect, it } from 'vitest';
import { drawRound, questionOf } from '../../../core/activityKit/roundDraw.ts';
import newPicturesActivity from '../activities/robot-new-pictures/activity.ts';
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

  it('gives distinct ids across seeds, difficulties, and bands even modulo 100000', () => {
    const a = generateRandomRobotPuzzle(1, 10, 'band-3-5');
    const b = generateRandomRobotPuzzle(100001, 1, 'band-3-5');
    const c = generateRandomRobotPuzzle(1, 1, 'band-3-5');
    const d = generateRandomRobotPuzzle(1, 10, 'band-6-8');
    expect(new Set([a.id, b.id, c.id, d.id]).size).toBe(4);
  });

  it('never draws the same visible picture twice in a row in robot-new-pictures', () => {
    const roundsActivity = newPicturesActivity;
    if (roundsActivity.kind !== 'rounds') throw new Error('Expected rounds activity');
    for (const band of ['band-3-5', 'band-6-8'] as const) {
      for (const difficulty of [1, 4, 8]) {
        for (let sessionSeed = 1; sessionSeed <= 25; sessionSeed++) {
          const asked: string[] = [];
          let prevShape: string | null = null;
          for (let round = 0; round < 5; round++) {
            const drawn = drawRound({
              sessionSeed,
              round,
              generate: (seed) => generateRandomRobotPuzzle(seed, difficulty, band),
              keyOf: (level) => questionOf(roundsActivity, level),
              asked,
            });
            const shape = JSON.stringify(
              drawn.level.target.map((seg) => ({
                fx: seg.from.x - drawn.level.world.start.x,
                fy: seg.from.y - drawn.level.world.start.y,
                tx: seg.to.x - drawn.level.world.start.x,
                ty: seg.to.y - drawn.level.world.start.y,
                color: seg.color,
              })),
            );
            expect(shape).not.toBe(prevShape);
            prevShape = shape;
            asked.push(drawn.key);
          }
        }
      }
    }
  });
});
