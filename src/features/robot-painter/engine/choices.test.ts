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
    if (block.kind === 'if-else') return stripIfs(block.elseBody);
    if (block.kind === 'repeat' || block.kind === 'repeat-until') return [{ ...block, body: stripIfs(block.body) }];
    return [block];
  });
}

function inlineIfBodies(list: readonly BlockDraft[]): BlockDraft[] {
  return list.flatMap((block): BlockDraft[] => {
    if (block.kind === 'if' || block.kind === 'if-else') return inlineIfBodies(block.body);
    if (block.kind === 'repeat' || block.kind === 'repeat-until') {
      return [{ ...block, body: inlineIfBodies(block.body) }];
    }
    return [block];
  });
}

function replaceUntilWithCount(list: readonly BlockDraft[], count: number): BlockDraft[] {
  return list.flatMap((block): BlockDraft[] => {
    if (block.kind === 'repeat-until')
      return [{ kind: 'repeat', count, body: replaceUntilWithCount(block.body, count) }];
    if (block.kind === 'repeat') return [{ ...block, body: replaceUntilWithCount(block.body, count) }];
    if (block.kind === 'if') return [{ ...block, body: replaceUntilWithCount(block.body, count) }];
    if (block.kind === 'if-else') {
      return [
        {
          ...block,
          body: replaceUntilWithCount(block.body, count),
          elseBody: replaceUntilWithCount(block.elseBody, count),
        },
      ];
    }
    return [block];
  });
}

function hasBlockKind(list: readonly BlockDraft[], kind: BlockDraft['kind']): boolean {
  return list.some((block) => {
    if (block.kind === kind) return true;
    if (block.kind === 'repeat' || block.kind === 'repeat-until' || block.kind === 'if') {
      return hasBlockKind(block.body, kind);
    }
    if (block.kind === 'if-else') return hasBlockKind(block.body, kind) || hasBlockKind(block.elseBody, kind);
    return false;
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

  it.each(
    steps
      .filter((puzzle) => {
        const blocks = toDraft(puzzle.solution).blocks;
        return hasBlockKind(blocks, 'if') || hasBlockKind(blocks, 'if-else');
      })
      .map((puzzle) => [puzzle.id, puzzle] as const),
  )('%s actually needs its if/if-else block (running only one branch fails)', (_id, puzzle) => {
    const draft = toDraft(puzzle.solution);
    const dropped = buildProgram(stripIfs(draft.blocks));
    const always = buildProgram(inlineIfBodies(draft.blocks));
    expect(runChoicePuzzle(puzzle, dropped).solved).toBe(false);
    expect(runChoicePuzzle(puzzle, always).solved).toBe(false);
  });

  it.each(
    steps
      .filter((puzzle) => hasBlockKind(toDraft(puzzle.solution).blocks, 'repeat-until'))
      .map((puzzle) => [puzzle.id, puzzle] as const),
  )('%s actually needs repeat-until (no single fixed repeat count solves every board)', (_id, puzzle) => {
    const draft = toDraft(puzzle.solution);
    for (let count = 0; count <= 10; count++) {
      const fixed = buildProgram(replaceUntilWithCount(draft.blocks, count));
      expect(runChoicePuzzle(puzzle, fixed).solved).toBe(false);
    }
  });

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
