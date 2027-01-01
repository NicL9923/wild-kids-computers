import { describe, expect, it } from 'vitest';
import activity from './activity.ts';
import {
  generateLevel,
  isShape,
  MAX_DIFFICULTY,
  SHAPES,
  simpleRulePredictions,
  type GrowLevel,
  type PatternItem,
  type RepeatLevel,
  type WhatComesNextLevel,
} from './level.ts';

const SEEDS = Array.from({ length: 300 }, (_, index) => index * 3_571 + 7);

/** Whether the row repeats every `period` items. */
function hasPeriod(row: readonly PatternItem[], period: number): boolean {
  return row.every((item, index) => index < period || item === row[index - period]);
}

/**
 * What makes a repeating row fair: its shortest repeating unit is the level's unit, every unit a
 * child could see repeat twice in full gives the same next item, and the choices offer that item once.
 */
function repeatProblems(level: RepeatLevel): string[] {
  const found: string[] = [];
  const { shown, answer, unit } = level;
  const shortest = Array.from({ length: shown.length }, (_, index) => index + 1).find((p) => hasPeriod(shown, p));
  if (shortest !== unit.length) found.push(`the row repeats every ${String(shortest)}, not ${String(unit.length)}`);
  if (shown.length < unit.length * 2) found.push('the unit is not shown twice');
  for (let period = 1; period * 2 <= shown.length; period += 1) {
    if (hasPeriod(shown, period) && shown[shown.length - period] !== answer) {
      found.push(`a unit of ${String(period)} gives another next item`);
    }
  }
  if (new Set(shown.slice(0, unit.length)).size !== new Set(unit).size) found.push('the first unit is not whole');
  if (level.choices.filter((choice) => choice === answer).length !== 1) found.push('the answer is not offered once');
  if (new Set(level.choices).size !== level.choices.length) found.push('a choice repeats');
  for (const item of shown) if (!level.choices.includes(item)) found.push(`${item} is in the row but not a choice`);
  const shapes = level.kind === 'shapes';
  for (const item of [...shown, ...level.choices]) {
    if ((SHAPES as readonly string[]).includes(item) !== shapes) found.push(`${item} is not one of the ${level.kind}`);
  }
  return found;
}

/**
 * What makes a growing row fair: at least four terms are shown, exactly one simple rule fits the
 * shown terms (predicting `answer`), and no wrong choice matches another simple rule.
 */
function growProblems(level: GrowLevel): string[] {
  const found: string[] = [];
  if (level.shown.length < 4) found.push('fewer than four terms shown');
  const predictions = simpleRulePredictions(level.shown);
  if (predictions.length !== 1 || predictions[0] !== level.answer) {
    found.push(`rules predict [${predictions.join(',')}] instead of [${String(level.answer)}]`);
  }
  if (level.choices.filter((c) => c === level.answer).length !== 1) found.push('the answer is not offered once');
  if (new Set(level.choices).size !== level.choices.length) found.push('a choice repeats');
  if (level.choices.some((c) => c < 1 || c > 100 || !Number.isInteger(c))) found.push('a choice is out of 1..100');
  return found;
}

function problems(level: WhatComesNextLevel): string[] {
  return level.mode === 'grow' ? growProblems(level) : repeatProblems(level);
}

describe('generateLevel', () => {
  // The design: unit lengths, row lengths, and choices per repeating difficulty.
  it.each([
    [1, [2], 4, 5, 3],
    [2, [2], 4, 7, 3],
    [3, [3], 6, 8, 3],
    [4, [3], 6, 8, 3],
    [5, [4], 8, 10, 3],
    [6, [4], 8, 10, 4],
    [7, [5, 6], 12, 17, 4],
  ])(
    'at difficulty %i repeats a unit of %j in rows of %i to %i, with %i choices or more',
    (difficulty, lengths, min, max, choices) => {
      const rows = new Set<number>();
      for (const seed of SEEDS) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        expect(level.mode).toBe('repeat');
        if (level.mode !== 'repeat') continue;
        expect(problems(level), `seed ${String(seed)}`).toEqual([]);
        expect(lengths).toContain(level.unit.length);
        expect(level.choices.length).toBe(Math.max(choices, new Set(level.unit).size));
        rows.add(level.shown.length);
      }
      expect(Math.min(...rows)).toBe(min);
      expect(Math.max(...rows)).toBe(max);
    },
  );

  it.each([8, 9, 10, 11])('at growing difficulty %i offers unambiguous four-term growing patterns', (difficulty) => {
    const rules = new Set<string>();
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-9-12');
      expect(level.mode).toBe('grow');
      if (level.mode !== 'grow') continue;
      expect(problems(level), `seed ${String(seed)}`).toEqual([]);
      expect(level.choices).toHaveLength(4);
      rules.add(level.rule);
    }
    expect(rules.size).toBeGreaterThanOrEqual(2);
  });

  it('never gives trivial +1 counting at the 9-12 floor', () => {
    for (const seed of SEEDS) {
      const level = generateLevel(seed, 8, 'band-9-12');
      if (level.mode !== 'grow') continue;
      expect((level.shown[1] ?? 0) - (level.shown[0] ?? 0)).toBeGreaterThanOrEqual(3);
    }
  });

  it("stays fair at both ends of every band's range", () => {
    if (activity.kind !== 'rounds') throw new Error('what-comes-next is a rounds activity');
    for (const band of activity.bands) {
      const range = activity.difficulty[band];
      if (range === undefined) throw new Error(`No range for ${band}`);
      for (const difficulty of [range.min, range.max]) {
        for (const seed of SEEDS) expect(problems(generateLevel(seed, difficulty, band))).toEqual([]);
      }
    }
  });

  it('uses pictures in some rounds and shapes in others', () => {
    const kinds = new Set(
      SEEDS.map((seed) => {
        const level = generateLevel(seed, 1, 'band-3-5');
        return level.mode === 'repeat' ? level.kind : 'grow';
      }),
    );
    expect([...kinds].toSorted((a, b) => a.localeCompare(b))).toEqual(['pictures', 'shapes']);
  });

  it('asks for every place in the unit over many rounds, not always the first', () => {
    const answers = new Set(
      SEEDS.map((seed) => {
        const level = generateLevel(seed, 3, 'band-3-5');
        return level.mode === 'repeat' ? level.unit[level.shown.length % level.unit.length] : undefined;
      }),
    );
    expect([...answers].toSorted((a, b) => (a ?? '').localeCompare(b ?? ''))).toEqual(['a', 'b']);
  });

  it('puts the answer in every place among the choices', () => {
    const places = new Set(
      SEEDS.map((seed) => {
        const level = generateLevel(seed, 6, 'band-6-8');
        return level.mode === 'repeat' ? level.choices.indexOf(level.answer) : -1;
      }),
    );
    expect([...places].toSorted((a, b) => a - b)).toEqual([0, 1, 2, 3]);
  });

  it('makes the first picture right less than half the time at level 7', () => {
    const manySeeds = Array.from({ length: 1_000 }, (_, index) => index * 3_571 + 7);
    const firstHits = manySeeds.filter((seed) => {
      const level = generateLevel(seed, 7, 'band-6-8');
      return level.mode === 'repeat' && level.shown[0] === level.answer;
    }).length;
    expect(firstHits / manySeeds.length).toBeLessThan(0.5);
  });

  it.each([0, MAX_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-3-5')).toThrow(/difficulty 1 to 11, not/);
  });
});

describe('simpleRulePredictions', () => {
  it('detects ambiguous sequences with more than one simple rule', () => {
    // 1, 2, 4 matches ratio 2 (-> 8) and +1, +2, +3 (-> 7) and 2n (-> 8).
    expect(simpleRulePredictions([1, 2, 4]).length).toBeGreaterThan(1);
    // 1, 2, 4, 8 uniquely predicts 16.
    expect(simpleRulePredictions([1, 2, 4, 8])).toEqual([16]);
    // 1, 3, 5, 7 uniquely predicts 9.
    expect(simpleRulePredictions([1, 3, 5, 7])).toEqual([9]);
    // 1, 3, 6, 10 uniquely predicts 15.
    expect(simpleRulePredictions([1, 3, 6, 10])).toEqual([15]);
  });
});

describe('isShape', () => {
  it('tells a shape from a picture', () => {
    expect(isShape('circle')).toBe(true);
    expect(isShape('apple')).toBe(false);
  });
});

describe('the fairness check', () => {
  it('catches a row that is too short to show its unit twice', () => {
    const level: RepeatLevel = {
      mode: 'repeat',
      kind: 'pictures',
      unit: 'abc',
      shown: ['apple', 'banana', 'pear', 'apple'],
      answer: 'banana',
      choices: ['apple', 'banana', 'pear'],
    };
    expect(problems(level)).toContain('the unit is not shown twice');
  });

  it('catches an ambiguous growing pattern', () => {
    const level: GrowLevel = {
      mode: 'grow',
      rule: 'double',
      visual: 'doubling',
      shown: [1, 2, 4],
      answer: 8,
      choices: [6, 7, 8, 9],
    };
    expect(growProblems(level)).toContain('fewer than four terms shown');
  });
});
