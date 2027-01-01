import { z } from 'zod';
import type { EmojiId } from '../../strings/shared/emoji.ts';
import {
  emptyPuzzleBank,
  savedPuzzleBankSchema,
  type SavedPuzzleBank,
  type SolvabilityResult,
} from './makeForSomeone.ts';

/**
 * Pure grid-maze model for "Make one for someone" (shared by Mazes and Arrow key maze):
 * cells are either open paths or hedge walls, with the critter at top-left and snack at
 * bottom-right. BFS verifies a valid open path exists before the puzzle can be saved.
 */

export interface GridCell {
  readonly x: number;
  readonly y: number;
}

export type GridDirection = 'up' | 'right' | 'down' | 'left';

export interface CustomGridMaze {
  readonly columns: number;
  readonly rows: number;
  /** Wall coordinates encoded as "x,y". Start (0,0) and goal (columns-1,rows-1) are always open. */
  readonly walls: readonly string[];
  readonly critter: EmojiId;
  readonly snack: EmojiId;
}

export type GridMazeInvalidReason = 'needs-walls' | 'no-path';

const MIN_CUSTOM_WALLS = 2;

const ALLOWED_CRITTERS = ['rabbit', 'mouse', 'bear', 'bee', 'turtle', 'cat'] as const satisfies readonly EmojiId[];
const ALLOWED_SNACKS = [
  'carrot',
  'cheese',
  'honey',
  'sunflower',
  'lettuce',
  'fish',
] as const satisfies readonly EmojiId[];

export const gridCellKey = (x: number, y: number): string => `${String(x)},${String(y)}`;

export function startOfGridMaze(): GridCell {
  return { x: 0, y: 0 };
}

export function goalOfGridMaze(maze: Pick<CustomGridMaze, 'columns' | 'rows'>): GridCell {
  return { x: maze.columns - 1, y: maze.rows - 1 };
}

export function isStartOrGoal(maze: Pick<CustomGridMaze, 'columns' | 'rows'>, x: number, y: number): boolean {
  return (x === 0 && y === 0) || (x === maze.columns - 1 && y === maze.rows - 1);
}

/** Toggles one interior cell between open path and hedge wall; ignores start, goal, and out-of-bounds. */
export function toggleGridWall(maze: CustomGridMaze, x: number, y: number): CustomGridMaze {
  if (x < 0 || y < 0 || x >= maze.columns || y >= maze.rows) return maze;
  if (isStartOrGoal(maze, x, y)) return maze;
  const key = gridCellKey(x, y);
  const exists = maze.walls.includes(key);
  const walls = exists ? maze.walls.filter((w) => w !== key) : [...maze.walls, key].toSorted();
  return { ...maze, walls };
}

const DELTAS: readonly (readonly [GridDirection, number, number])[] = [
  ['up', 0, -1],
  ['right', 1, 0],
  ['down', 0, 1],
  ['left', -1, 0],
];

/** Moves one cell if inside the grid and not a wall; otherwise returns null. */
export function stepGridMaze(maze: CustomGridMaze, from: GridCell, direction: GridDirection): GridCell | null {
  const delta = DELTAS.find(([d]) => d === direction);
  if (delta === undefined) return null;
  const x = from.x + delta[1];
  const y = from.y + delta[2];
  if (x < 0 || y < 0 || x >= maze.columns || y >= maze.rows) return null;
  if (maze.walls.includes(gridCellKey(x, y))) return null;
  return { x, y };
}

/** Shortest sequence of directions from start to goal through open cells, or null if blocked. */
export function gridMazeShortestPath(maze: CustomGridMaze): GridDirection[] | null {
  const start = startOfGridMaze();
  const goal = goalOfGridMaze(maze);
  const wallSet = new Set(maze.walls);
  if (wallSet.has(gridCellKey(start.x, start.y)) || wallSet.has(gridCellKey(goal.x, goal.y))) return null;

  const seen = new Set<string>([gridCellKey(start.x, start.y)]);
  const queue: { cell: GridCell; path: GridDirection[] }[] = [{ cell: start, path: [] }];
  for (const current of queue) {
    if (current.cell.x === goal.x && current.cell.y === goal.y) return current.path;
    for (const [dir, dx, dy] of DELTAS) {
      const nx = current.cell.x + dx;
      const ny = current.cell.y + dy;
      if (nx < 0 || ny < 0 || nx >= maze.columns || ny >= maze.rows) continue;
      const key = gridCellKey(nx, ny);
      if (wallSet.has(key) || seen.has(key)) continue;
      seen.add(key);
      queue.push({ cell: { x: nx, y: ny }, path: [...current.path, dir] });
    }
  }
  return null;
}

/** Checks that a custom maze has enough walls to be a puzzle and an open path from start to goal. */
export function validateGridMaze(maze: CustomGridMaze): SolvabilityResult<GridMazeInvalidReason> {
  if (maze.walls.length < MIN_CUSTOM_WALLS) {
    return { ok: false, reason: 'needs-walls' };
  }
  if (gridMazeShortestPath(maze) === null) {
    return { ok: false, reason: 'no-path' };
  }
  return { ok: true };
}

const customGridMazeSchema: z.ZodType<CustomGridMaze> = z
  .object({
    columns: z.int().min(4).max(7),
    rows: z.int().min(3).max(5),
    walls: z.array(z.string().regex(/^\d+,\d+$/)).max(35),
    critter: z.enum(ALLOWED_CRITTERS),
    snack: z.enum(ALLOWED_SNACKS),
  })
  .refine((maze) => validateGridMaze(maze).ok, 'Custom maze must be solvable.');

export type SavedGridMazesState = SavedPuzzleBank<CustomGridMaze>;

export const savedGridMazesSchema: z.ZodType<SavedGridMazesState> = savedPuzzleBankSchema(customGridMazeSchema);

export const emptySavedGridMazes = (): SavedGridMazesState => emptyPuzzleBank<CustomGridMaze>();
