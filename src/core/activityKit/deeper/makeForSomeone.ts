import { z } from 'zod';

/**
 * Pure data model and Zod schema factory for "Make one for someone": a child builds a puzzle,
 * the app checks that it can be solved, saves it for this child on this device only (through
 * the activity's own `kit.state`), and someone in the same room plays it.
 */

export const MAX_SAVED_PUZZLES = 12;

export interface SavedPuzzleEntry<T> {
  readonly id: string;
  readonly createdAt: number;
  readonly puzzle: T;
}

export interface SavedPuzzleBank<T> {
  readonly puzzles: readonly SavedPuzzleEntry<T>[];
}

export type SolvabilityResult<Reason extends string = string> =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: Reason };

export type SavePuzzleOutcome<T, Reason extends string = string> =
  | { readonly ok: true; readonly entry: SavedPuzzleEntry<T>; readonly bank: SavedPuzzleBank<T> }
  | { readonly ok: false; readonly reason: Reason | 'shelf-full'; readonly bank: SavedPuzzleBank<T> };

export function emptyPuzzleBank<T>(): SavedPuzzleBank<T> {
  return { puzzles: [] };
}

/**
 * Builds a Zod schema for a child's device-local bank of puzzles. Invalid entries are dropped
 * individually so one damaged item never loses the rest, and the list is trimmed to `maxCount`.
 */
export function savedPuzzleBankSchema<T>(
  puzzleSchema: z.ZodType<T>,
  maxCount = MAX_SAVED_PUZZLES,
): z.ZodType<SavedPuzzleBank<T>> {
  const entrySchema = z.object({
    id: z.string().min(1).max(64),
    createdAt: z.number().nonnegative(),
    puzzle: puzzleSchema,
  });
  return z
    .object({
      puzzles: z
        .array(z.unknown())
        .transform((items): SavedPuzzleEntry<T>[] => {
          const kept: SavedPuzzleEntry<T>[] = [];
          const seen = new Set<string>();
          for (const raw of items) {
            const parsed = entrySchema.safeParse(raw);
            if (!parsed.success || seen.has(parsed.data.id)) continue;
            seen.add(parsed.data.id);
            kept.push(parsed.data);
            if (kept.length >= maxCount) break;
          }
          return kept;
        })
        .default([]),
    })
    .transform((data): SavedPuzzleBank<T> => ({ puzzles: data.puzzles }));
}

/**
 * Validates that `puzzle` can be solved and, when valid, updates an existing entry with the same
 * `id` in place or saves a new one at the front of the child's bank. Unsolvable puzzles are never
 * saved, and when the shelf is full at `maxCount`, returns `'shelf-full'` instead of silently
 * dropping the oldest puzzle.
 */
export function checkAndSavePuzzle<T, Reason extends string>(
  bank: SavedPuzzleBank<T>,
  puzzle: T,
  validate: (candidate: T) => SolvabilityResult<Reason>,
  id: string,
  nowMs: number,
  maxCount = MAX_SAVED_PUZZLES,
): SavePuzzleOutcome<T, Reason> {
  const checked = validate(puzzle);
  if (!checked.ok) {
    return { ok: false, reason: checked.reason, bank };
  }
  const entry: SavedPuzzleEntry<T> = {
    id,
    createdAt: Math.max(0, Math.trunc(nowMs)),
    puzzle,
  };
  const existingIndex = bank.puzzles.findIndex((item) => item.id === id);
  if (existingIndex !== -1) {
    return {
      ok: true,
      entry,
      bank: { puzzles: bank.puzzles.map((item, idx) => (idx === existingIndex ? entry : item)) },
    };
  }
  if (bank.puzzles.length >= maxCount) {
    return { ok: false, reason: 'shelf-full', bank };
  }
  return {
    ok: true,
    entry,
    bank: { puzzles: [entry, ...bank.puzzles] },
  };
}

/** Removes one saved puzzle by id. */
export function removeSavedPuzzle<T>(bank: SavedPuzzleBank<T>, id: string): SavedPuzzleBank<T> {
  return { puzzles: bank.puzzles.filter((item) => item.id !== id) };
}

/** Clears every saved puzzle from the bank. */
export function clearSavedPuzzles<T>(): SavedPuzzleBank<T> {
  return { puzzles: [] };
}
