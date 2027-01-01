import { describe, expect, it } from 'vitest';
import {
  emptySavedGridMazes,
  gridMazeShortestPath,
  savedGridMazesSchema,
  stepGridMaze,
  toggleGridWall,
  validateGridMaze,
  type CustomGridMaze,
} from './gridMaze.ts';

const baseMaze: CustomGridMaze = {
  columns: 5,
  rows: 4,
  walls: [],
  critter: 'rabbit',
  snack: 'carrot',
};

describe('gridMaze', () => {
  it('requires at least two walls and an open BFS path from start to goal', () => {
    expect(validateGridMaze(baseMaze)).toEqual({ ok: false, reason: 'needs-walls' });

    const withTwoWalls = toggleGridWall(toggleGridWall(baseMaze, 1, 0), 2, 2);
    expect(validateGridMaze(withTwoWalls)).toEqual({ ok: true });
    expect(gridMazeShortestPath(withTwoWalls)).not.toBeNull();

    // Blocking every route around start makes it unsolvable.
    const blocked = toggleGridWall(toggleGridWall(baseMaze, 1, 0), 0, 1);
    expect(validateGridMaze(blocked)).toEqual({ ok: false, reason: 'no-path' });
    expect(gridMazeShortestPath(blocked)).toBeNull();
  });

  it('never places walls on start or goal and steps cleanly around walls', () => {
    const unchangedStart = toggleGridWall(baseMaze, 0, 0);
    const unchangedGoal = toggleGridWall(baseMaze, 4, 3);
    expect(unchangedStart.walls).toEqual([]);
    expect(unchangedGoal.walls).toEqual([]);

    const walled = toggleGridWall(toggleGridWall(baseMaze, 1, 0), 2, 2);
    expect(stepGridMaze(walled, { x: 0, y: 0 }, 'right')).toBeNull();
    expect(stepGridMaze(walled, { x: 0, y: 0 }, 'down')).toEqual({ x: 0, y: 1 });
  });

  it('validates saved mazes through Zod and drops unsolvable ones', () => {
    expect(emptySavedGridMazes().puzzles).toEqual([]);
    const valid = toggleGridWall(toggleGridWall(baseMaze, 1, 0), 2, 2);
    const invalid = toggleGridWall(toggleGridWall(baseMaze, 1, 0), 0, 1);
    const parsed = savedGridMazesSchema.parse({
      puzzles: [
        { id: 'ok', createdAt: 1, puzzle: valid },
        { id: 'blocked', createdAt: 2, puzzle: invalid },
      ],
    });
    expect(parsed.puzzles.map((e) => e.id)).toEqual(['ok']);
  });
});
