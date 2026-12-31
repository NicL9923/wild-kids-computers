import { describe, expect, it } from 'vitest';
import { asContentBand, asLookBand, type Band } from '../core/bands.ts';
import { allActivityModules } from './activities.ts';

/**
 * A number row shows its numbers smallest first, so the place of the answer in the row must not
 * say which number it is. A child who always picks the same place, such as the middle, may win
 * no more often than a guess would. The one allowed tell is at the floor of the numbers, where
 * there is nothing smaller to offer.
 *
 * Every rounds activity whose level has a `choices` list of numbers in ascending order counts,
 * so a new number row is covered without listing it here.
 */

const SEEDS = Array.from({ length: 3000 }, (_, index) => index * 7919 + 13);

/** How far a place may be from an even share, when there is room on both sides of the answer. */
const EVEN_SLACK = 0.06;
/** How far above an even share a place may be at all, floor rounds included. */
const FLOOR_SLACK = 0.25;

interface Row {
  readonly choices: readonly number[];
  readonly answer: number;
}

function isAscendingNumbers(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.every((each: unknown, index) => typeof each === 'number' && (index === 0 || each > Number(value[index - 1])))
  );
}

/** One field of a level, whatever shape the activity gives it. */
function field(level: unknown, name: string): unknown {
  if (typeof level !== 'object' || level === null) return undefined;
  const value: unknown = Reflect.get(level, name);
  return value;
}

/** The number row of a level, or null when the level shows none. */
function rowOf(level: unknown, where: string): Row | null {
  const [choices, answer, count] = [field(level, 'choices'), field(level, 'answer'), field(level, 'count')];
  if (!isAscendingNumbers(choices) || choices.length < 2) return null;
  const wanted = typeof answer === 'number' ? answer : count;
  if (typeof wanted !== 'number' || !choices.includes(wanted)) {
    throw new Error(`${where}: a number row names the number to find "answer".`);
  }
  return { choices, answer: wanted };
}

/** The rows of one activity at one band and difficulty, or none when it is not a number row. */
function rowsAt(generate: (seed: number) => unknown, where: string): Row[] {
  const rows: Row[] = [];
  for (const seed of SEEDS) {
    const level = generate(seed);
    // A row that is only sometimes ascending is a shuffled row, which has no order to tell by.
    const choices = field(level, 'choices');
    if (Array.isArray(choices) && choices.every((each) => typeof each === 'number') && !isAscendingNumbers(choices)) {
      return [];
    }
    const row = rowOf(level, where);
    if (row !== null) rows.push(row);
  }
  return rows;
}

function shares(rows: readonly Row[], places: number): number[] {
  return Array.from(
    { length: places },
    (_, place) => rows.filter((row) => row.choices.indexOf(row.answer) === place).length / rows.length,
  );
}

const cases = allActivityModules.flatMap(({ definition }) => {
  if (definition.kind !== 'rounds') return [];
  return definition.bands.flatMap((band: Band) => {
    const range = definition.difficulty[band];
    if (range === undefined) return [];
    return Array.from({ length: range.max - range.min + 1 }, (_, index) => ({
      id: definition.id,
      band,
      difficulty: range.min + index,
      generate: (seed: number) =>
        definition.generateLevel(seed, range.min + index, asContentBand(band), asLookBand(band)),
    }));
  });
});

const numberRows = cases
  .map((each) => ({ ...each, rows: rowsAt(each.generate, `${each.id} ${each.band} ${String(each.difficulty)}`) }))
  .filter((each) => each.rows.length > 0);

describe('number rows', () => {
  it('are found in every activity that has one', () => {
    expect([...new Set(numberRows.map((each) => each.id))]).toEqual(
      expect.arrayContaining([
        'add-and-subtract',
        'count-the-flowers',
        'make-ten',
        'number-line',
        'skip-counting',
        'times-tables',
      ]),
    );
  });

  it.each(numberRows.map((each) => [each.id, each.band, each.difficulty, each.rows] as const))(
    '%s %s difficulty %i does not give the answer away by its place',
    (_id, _band, _difficulty, rows) => {
      const places = Math.max(...rows.map((row) => row.choices.length));
      const sized = rows.filter((row) => row.choices.length === places);
      for (const share of shares(sized, places)) expect(share).toBeLessThanOrEqual(1 / places + FLOOR_SLACK);

      const lowest = Math.min(...sized.flatMap((row) => row.choices));
      const highest = Math.max(...sized.flatMap((row) => row.choices));
      const roomy = sized.filter((row) => row.answer - lowest >= places - 1 && highest - row.answer >= places - 1);
      // A tier of very small numbers has almost no rounds away from its floor.
      if (roomy.length < 500) return;
      for (const share of shares(roomy, places)) {
        expect(share).toBeGreaterThanOrEqual(1 / places - EVEN_SLACK);
        expect(share).toBeLessThanOrEqual(1 / places + EVEN_SLACK);
      }
    },
  );
});
