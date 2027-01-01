import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  checkAndSavePuzzle,
  clearSavedPuzzles,
  emptyPuzzleBank,
  removeSavedPuzzle,
  savedPuzzleBankSchema,
} from './makeForSomeone.ts';

const simplePuzzle = z.object({
  size: z.int().min(2).max(8),
  open: z.boolean(),
});

const validateSimple = (p: { size: number; open: boolean }) =>
  p.open ? ({ ok: true } as const) : ({ ok: false, reason: 'blocked' } as const);

describe('makeForSomeone', () => {
  it('refuses to save unsolvable puzzles and saves solvable ones at the front, capped at maxCount', () => {
    let bank = emptyPuzzleBank<{ size: number; open: boolean }>();
    const bad = checkAndSavePuzzle(bank, { size: 4, open: false }, validateSimple, 'p1', 1000, 2);
    expect(bad).toEqual({ ok: false, reason: 'blocked', bank: { puzzles: [] } });

    const s1 = checkAndSavePuzzle(bank, { size: 4, open: true }, validateSimple, 'p1', 1000, 2);
    expect(s1.ok).toBe(true);
    bank = s1.bank;
    const s2 = checkAndSavePuzzle(bank, { size: 5, open: true }, validateSimple, 'p2', 2000, 2);
    bank = s2.bank;
    const s3 = checkAndSavePuzzle(bank, { size: 6, open: true }, validateSimple, 'p3', 3000, 2);
    bank = s3.bank;

    expect(bank.puzzles.map((e) => e.id)).toEqual(['p3', 'p2']);

    const afterRemove = removeSavedPuzzle(bank, 'p3');
    expect(afterRemove.puzzles.map((e) => e.id)).toEqual(['p2']);
    expect(clearSavedPuzzles().puzzles).toEqual([]);
  });

  it('drops corrupt entries individually when parsing saved device data', () => {
    const schema = savedPuzzleBankSchema(simplePuzzle, 3);
    const parsed = schema.parse({
      puzzles: [
        { id: 'good-1', createdAt: 100, puzzle: { size: 4, open: true } },
        { id: 'bad-size', createdAt: 200, puzzle: { size: 99, open: true } },
        { id: 'good-1', createdAt: 300, puzzle: { size: 3, open: true } }, // duplicate id dropped
        'not-an-object',
        { id: 'good-2', createdAt: 400, puzzle: { size: 5, open: false } },
      ],
    });
    expect(parsed.puzzles.map((e) => e.id)).toEqual(['good-1', 'good-2']);
  });
});
