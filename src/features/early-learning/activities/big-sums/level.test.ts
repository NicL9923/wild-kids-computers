import { describe, expect, it } from 'vitest';
import { t } from '../../../../core/strings/defineStrings.ts';
import { columnsOf, generateLevel, MAX_SUM_DIFFICULTY, type SumLevel } from './level.ts';
import { whyColumn, whyColumnMiss } from './speech.ts';
import { strings } from './strings.ts';

const SEEDS = Array.from({ length: 500 }, (_, index) => index * 7_919 + 11);
const levels = (difficulty: number) => SEEDS.map((seed) => generateLevel(seed, difficulty, 'band-9-12'));
const moved = (level: SumLevel) => columnsOf(level).filter((column) => column.outgoing === 1).length;
const written = (level: SumLevel) =>
  Number(
    columnsOf(level)
      .map((column) => String(column.digit))
      .toReversed()
      .join(''),
  );

describe('columnsOf', () => {
  it('trades into the next column when adding', () => {
    expect(columnsOf({ operation: 'add', top: 47, bottom: 38, answer: 85 })).toEqual([
      { top: 7, bottom: 8, incoming: 0, outgoing: 1, working: 15, digit: 5 },
      { top: 4, bottom: 3, incoming: 1, outgoing: 0, working: 8, digit: 8 },
    ]);
  });

  it('trades across a zero when taking away', () => {
    expect(columnsOf({ operation: 'subtract', top: 402, bottom: 157, answer: 245 })).toEqual([
      { top: 2, bottom: 7, incoming: 0, outgoing: 1, working: 12, digit: 5 },
      { top: 0, bottom: 5, incoming: 1, outgoing: 1, working: 9, digit: 4 },
      { top: 4, bottom: 1, incoming: 1, outgoing: 0, working: 3, digit: 2 },
    ]);
  });
});

describe('speech', () => {
  it('uses trade wording and never says borrow or carry', () => {
    const allText = Object.values(strings)
      .map((handle) => t(handle).toLowerCase())
      .join(' ');
    expect(allText).not.toContain('borrow');
    expect(allText).not.toContain('carry');
    expect(allText).toContain('trade');

    const [ones, tens] = columnsOf({ operation: 'add', top: 47, bottom: 38, answer: 85 });
    expect(ones && whyColumn('add', 0, ones).flat()).toContain(strings.andTradeTen);
    expect(tens && whyColumnMiss('add', 1, tens, 7)).toBe(strings.rememberTradedIn);
  });
});

describe('generateLevel', () => {
  // The design table: operations, digits, trades, and whether blocks start visible.
  it.each([
    [1, ['add'], 2, 0, 0, true],
    [2, ['add'], 2, 0, 1, true],
    [3, ['subtract'], 2, 0, 0, true],
    [4, ['subtract'], 2, 0, 1, true],
    [5, ['add', 'subtract'], 3, 1, 2, true],
    [6, ['add', 'subtract'], 3, 1, 2, false],
    [7, ['add', 'subtract'], 3, 2, 2, false],
  ])(
    'at difficulty %i gives %s with %i digits, trading %i to %i times, blocks=%s',
    (difficulty, operations, digits, least, most, showBlocks) => {
      const seenOps = new Set<string>();
      const seenMoves = new Set<number>();
      for (const level of levels(difficulty)) {
        seenOps.add(level.operation);
        seenMoves.add(moved(level));
        expect(level.showBlocks).toBe(showBlocks);
        expect(String(level.top)).toHaveLength(digits);
        expect(String(level.bottom)).toHaveLength(digits);
        expect(level.answer).toBe(level.operation === 'add' ? level.top + level.bottom : level.top - level.bottom);
        expect(level.answer).toBeGreaterThan(0);
        expect(level.answer).toBeLessThan(10 ** digits);
        expect(written(level), JSON.stringify(level)).toBe(level.answer);
        expect(moved(level)).toBeGreaterThanOrEqual(least);
        expect(moved(level)).toBeLessThanOrEqual(most);
      }
      expect([...seenOps].toSorted((a, b) => a.localeCompare(b))).toEqual(operations);
      expect(seenMoves.has(least)).toBe(true);
      expect(seenMoves.has(most)).toBe(true);
    },
  );

  it('repeats a round for the same seed', () => {
    expect(generateLevel(3, 5, 'band-9-12')).toEqual(generateLevel(3, 5, 'band-9-12'));
  });

  it.each([0, MAX_SUM_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-9-12')).toThrow(
      `Big sums has difficulty 1 to ${String(MAX_SUM_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  });
});
