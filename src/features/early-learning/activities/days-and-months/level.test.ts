import { describe, expect, it } from 'vitest';
import { CYCLE_LENGTH, generateLevel, MAX_DIFFICULTY, nearMisses, step, type DaysAndMonthsLevel } from './level.ts';

const byNumber = (a: number, b: number) => a - b;

const SEEDS = Array.from({ length: 300 }, (_, index) => index * 9_973 + 3);

/** What makes a round fair: one right answer offered once, or a real run that starts out of order. */
function problems(level: DaysAndMonthsLevel): string[] {
  const found: string[] = [];
  const length = CYCLE_LENGTH[level.cycle];
  if (level.mode === 'order') {
    level.run.forEach((item, index) => {
      if (index > 0 && item !== ((level.run[index - 1] ?? 0) + 1) % length) found.push('the run skips');
    });
    const expectedTiles = level.anchored ? level.run.slice(1) : level.run;
    if ([...level.tiles].toSorted(byNumber).join() !== [...expectedTiles].toSorted(byNumber).join())
      found.push('the tiles are not the run');
    if (level.tiles.join() === expectedTiles.join()) found.push('the tiles start in order');
    if (level.anchored && level.tiles.includes(level.run[0] ?? -1)) found.push('the anchor repeats in tiles');
  } else {
    const expected = (level.given + (level.mode === 'after' ? 1 : length - 1)) % length;
    if (level.answer !== expected) found.push('the answer is wrong');
    if (level.choices.filter((choice) => choice === level.answer).length !== 1)
      found.push('the answer is not offered once');
    if (level.choices.includes(level.given)) found.push('the prompt item is offered as a choice');
    if (new Set(level.choices).size !== level.choices.length) found.push('a choice repeats');
    if (level.choices.some((choice) => choice < 0 || choice >= length)) found.push('a choice is not a day or month');
  }
  return found;
}

/** Whether the round goes round the end of the week or year. */
function wraps(level: DaysAndMonthsLevel): boolean {
  if (level.mode === 'order') return level.run.some((item, index) => index > 0 && item < (level.run[index - 1] ?? 0));
  return Math.abs(level.answer - level.given) > 1;
}

describe('generateLevel', () => {
  // The design table: the kinds of round each difficulty mixes, as cycle, mode, and count, and
  // which of them may go round the end of the week or year.
  it.each([
    [1, ['days after 3'], []],
    [2, ['days after 3', 'days before 3'], []],
    [3, ['days after 3', 'days before 3', 'days order 3'], ['days after 3', 'days before 3']],
    [4, ['days order 4', 'months after 3'], ['days order 4']],
    [5, ['days order 5', 'months after 3', 'months before 3'], ['days order 5', 'months after 3', 'months before 3']],
    [6, ['months before 4', 'months order 3'], ['months before 4']],
    [7, ['months after 4', 'months order 4'], ['months after 4', 'months order 4']],
    [
      8,
      ['months after 4', 'months before 4', 'months order 5'],
      ['months after 4', 'months before 4', 'months order 5'],
    ],
  ])('at difficulty %i mixes %j, going round the end only in %j', (difficulty, kinds, wrapping) => {
    const seen = new Set<string>();
    const wrapped = new Set<string>();
    const anchored = new Set<string>();
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-6-8');
      expect(problems(level), `seed ${String(seed)}`).toEqual([]);
      const count = level.mode === 'order' ? level.run.length : level.choices.length;
      const kind = `${level.cycle} ${level.mode} ${String(count)}`;
      seen.add(kind);
      if (wraps(level)) wrapped.add(kind);
      if (level.mode === 'order' && level.anchored) anchored.add(kind);
    }
    expect([...seen].toSorted((a, b) => a.localeCompare(b))).toEqual(kinds);
    expect([...wrapped].toSorted((a, b) => a.localeCompare(b))).toEqual(wrapping);
    expect([...anchored].toSorted((a, b) => a.localeCompare(b))).toEqual(
      wrapping.filter((kind) => kind.includes('order')),
    );
  });

  it('starts order rounds in many mixed orders, some with a name already in its place', () => {
    const orders = SEEDS.map((seed) => generateLevel(seed, 6, 'band-6-8')).flatMap((level) =>
      level.mode === 'order' ? [level.tiles.map((item) => level.run.indexOf(item)).join('')] : [],
    );
    // Of the five mixed orders of three, the two that move every name and the three that keep one.
    expect(new Set(orders)).toEqual(new Set(['120', '201', '021', '102', '210']));
  });

  it('has one right order whether the child starts the week on Sunday or on Monday', () => {
    // With no first day shown, "Sunday, Friday, Saturday" is as right as "Friday, Saturday,
    // Sunday" to a child whose week starts on Sunday.
    for (let difficulty = 1; difficulty <= MAX_DIFFICULTY; difficulty += 1) {
      for (const seed of SEEDS) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        if (level.mode !== 'order' || level.anchored) continue;
        const sundayFirst = (item: number) => (level.cycle === 'days' ? (item + 1) % 7 : item);
        const orders = [byNumber, (a: number, b: number) => sundayFirst(a) - sundayFirst(b)];
        for (const order of orders) expect(level.tiles.toSorted(order), `seed ${String(seed)}`).toEqual(level.run);
      }
    }
  });

  it('repeats a round for the same seed and changes it for another', () => {
    expect(generateLevel(3, 5, 'band-6-8')).toEqual(generateLevel(3, 5, 'band-6-8'));
    expect(generateLevel(3, 5, 'band-6-8')).not.toEqual(generateLevel(4, 5, 'band-6-8'));
  });

  it('puts the answer in every place across rounds', () => {
    const places = new Set(
      SEEDS.map((seed) => {
        const level = generateLevel(seed, 1, 'band-6-8');
        return level.mode === 'order' ? -1 : level.choices.indexOf(level.answer);
      }),
    );
    expect([...places].toSorted(byNumber)).toEqual([0, 1, 2]);
  });

  it.each([0, MAX_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-6-8')).toThrow(
      `Days and months has difficulty 1 to 8, not ${String(difficulty)}.`,
    );
  });
});

describe('step', () => {
  it.each([
    ['days', 6, 1, 0],
    ['days', 0, -1, 6],
    ['months', 11, 1, 0],
    ['months', 0, -1, 11],
    ['months', 4, 2, 6],
  ] as const)('in %s goes from %i by %i to %i', (cycle, from, by, to) => {
    expect(step(cycle, from, by)).toBe(to);
  });
});

describe('nearMisses', () => {
  it('offers the day before, the day after next, and two days back for "after", never the day itself', () => {
    // After Tuesday (1) is Wednesday (2).
    expect(nearMisses('days', 1, 2)).toEqual([0, 3, 6]);
    expect(nearMisses('days', 1, 2)).not.toContain(1);
  });

  it('offers the month after, the month before last, and two months ahead for "before", never the month itself', () => {
    // Before January (0) is December (11).
    expect(nearMisses('months', 0, 11)).toEqual([1, 10, 2]);
    expect(nearMisses('months', 0, 11)).not.toContain(0);
  });
});
