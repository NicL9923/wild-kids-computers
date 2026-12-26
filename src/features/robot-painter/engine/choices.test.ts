import { describe, expect, it } from 'vitest';
import { solveGarden, type Garden } from '../../../core/curriculum/garden.ts';
import { steps } from '../activities/robot-choices/level.ts';
import { runChoicePuzzle, type ChoiceBoard } from './choices.ts';
import { toDraft, type BlockDraft } from './program.ts';
import { buildProgram } from './validate.ts';

function boardAsGarden(board: ChoiceBoard): Garden {
  const width = board.canvas.width + 1;
  const height = board.canvas.height + 1;
  const cell = (point: { x: number; y: number }) => Math.round(point.y) * width + Math.round(point.x);
  return {
    width,
    height,
    start: cell(board.start),
    flower: cell(board.finish),
    rocks: board.rocks.map(cell),
    limit: 60,
    moves: ['up', 'right', 'down', 'left'],
  };
}

function stripIfs(list: readonly BlockDraft[]): BlockDraft[] {
  return list.flatMap((block): BlockDraft[] => {
    if (block.kind === 'if') return [];
    if (block.kind === 'repeat') return [{ ...block, body: stripIfs(block.body) }];
    return [block];
  });
}

function inlineIfBodies(list: readonly BlockDraft[]): BlockDraft[] {
  return list.flatMap((block): BlockDraft[] => {
    if (block.kind === 'if') return inlineIfBodies(block.body);
    if (block.kind === 'repeat') return [{ ...block, body: inlineIfBodies(block.body) }];
    return [block];
  });
}

describe('robot choice puzzles', () => {
  it('orders puzzles from 1 with no gaps and unique ids', () => {
    expect(steps.map((step) => step.order)).toEqual(steps.map((_, i) => i + 1));
    expect(new Set(steps.map((step) => step.id)).size).toBe(steps.length);
  });

  it('has at least six choice puzzles', () => {
    expect(steps.length).toBeGreaterThanOrEqual(6);
  });

  it.each(steps.map((puzzle) => [puzzle.id, puzzle] as const))(
    '%s solves every board with its reference solution and every board is solvable',
    (_id, puzzle) => {
      for (const board of puzzle.boards) {
        expect(solveGarden(boardAsGarden(board))).not.toBeNull();
      }
      expect(runChoicePuzzle(puzzle, puzzle.solution).solved).toBe(true);
    },
  );

  it.each(steps.map((puzzle) => [puzzle.id, puzzle] as const))(
    '%s actually needs its if block (dropping or always running the body fails)',
    (_id, puzzle) => {
      const draft = toDraft(puzzle.solution);
      const dropped = buildProgram(stripIfs(draft.blocks));
      const always = buildProgram(inlineIfBodies(draft.blocks));
      expect(runChoicePuzzle(puzzle, dropped).solved).toBe(false);
      expect(runChoicePuzzle(puzzle, always).solved).toBe(false);
    },
  );

  it('requires both if-rock-ahead and if-tile-red on rockAndRed', () => {
    const puzzle = steps.find((each) => each.id === 'rockAndRed');
    if (puzzle === undefined) throw new Error('Missing rockAndRed');
    const draft = toDraft(puzzle.solution);
    const stripCondition = (list: readonly BlockDraft[], cond: 'rock-ahead' | 'tile-red'): BlockDraft[] =>
      list.flatMap((block): BlockDraft[] => {
        if (block.kind === 'if' && block.condition === cond) return [];
        if (block.kind === 'repeat') return [{ ...block, body: stripCondition(block.body, cond) }];
        return [block];
      });
    expect(runChoicePuzzle(puzzle, buildProgram(stripCondition(draft.blocks, 'rock-ahead'))).solved).toBe(false);
    expect(runChoicePuzzle(puzzle, buildProgram(stripCondition(draft.blocks, 'tile-red'))).solved).toBe(false);
  });
});
