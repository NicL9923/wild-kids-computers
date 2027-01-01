import { describe, expect, it } from 'vitest';
import { evaluateSetup, generateLevel, MAX_DIFFICULTY, MAX_PAST_DIFFICULTY, type PlantFairTestLevel } from './level.ts';
import { EVAL_SCENARIOS, RIGHT_CHOICE, RUN_SCENARIOS, runScenarioById } from './scenarios.ts';

const SEEDS = Array.from({ length: 240 }, (_, index) => index * 5_101 + 13);

function problems(level: PlantFairTestLevel): string[] {
  const found: string[] = [];
  if (level.choices.length !== 3) found.push('should offer 3 choices');
  if (new Set(level.choices).size !== 3) found.push('choice repeats');
  if (!level.choices.includes(RIGHT_CHOICE)) found.push('right choice missing');
  if (level.mode === 'run') {
    const scenario = runScenarioById(level.scenarioId);
    if (!level.variables.includes(scenario.testVar)) found.push('testVar not in visible variables');
    if (evaluateSetup(level.plantA, level.initialB, level.variables, scenario.testVar) === 'fair') {
      found.push('initial setup is already fair');
    }
    // A plant kept in the dark stretches for light, so it alone outgrows the healthy one.
    if (scenario.heightB > scenario.heightA !== (scenario.testVar === 'light')) found.push('wrong plant is taller');
  }
  return found;
}

describe('plant-fair-test generateLevel', () => {
  it.each([
    [1, 2],
    [2, 2],
    [3, 3],
    [4, 3],
  ])('at difficulty %i runs an interactive fair test with %i variables', (difficulty, varCount) => {
    const seen = new Set<string>();
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-6-8');
      expect(problems(level), `seed ${String(seed)}`).toEqual([]);
      if (level.mode !== 'run') throw new Error('Expected run mode');
      expect(level.variables).toHaveLength(varCount);
      seen.add(level.scenarioId);
    }
    expect(seen.size).toBe(varCount === 2 ? 4 : RUN_SCENARIOS.length);
  });

  it.each([5, 6, 7])('at difficulty %i evaluates fairness or repeat-trial data', (difficulty) => {
    const seen = new Set<string>();
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-9-12');
      expect(problems(level), `seed ${String(seed)}`).toEqual([]);
      if (level.mode !== 'evaluate') throw new Error('Expected evaluate mode');
      seen.add(level.scenarioId);
    }
    const expectedCount =
      difficulty === 5 ? EVAL_SCENARIOS.filter((s) => s.kind === 'fairness').length : EVAL_SCENARIOS.length;
    expect(seen.size).toBe(expectedCount);
  });

  it('evaluates fair, no-change, too-many, and wrong-variable setups accurately', () => {
    const a = { light: true, water: true, warmth: true };
    const vars = ['light', 'water', 'warmth'] as const;
    expect(evaluateSetup(a, { light: true, water: true, warmth: true }, vars, 'light')).toBe('no-change');
    expect(evaluateSetup(a, { light: false, water: true, warmth: true }, vars, 'light')).toBe('fair');
    expect(evaluateSetup(a, { light: true, water: false, warmth: true }, vars, 'light')).toBe('wrong-variable');
    expect(evaluateSetup(a, { light: false, water: false, warmth: true }, vars, 'light')).toBe('too-many');
  });

  it('is pure for the same seed and changes for another', () => {
    expect(generateLevel(3, 3, 'band-6-8')).toEqual(generateLevel(3, 3, 'band-6-8'));
    expect(generateLevel(3, 3, 'band-6-8')).not.toEqual(generateLevel(4, 3, 'band-6-8'));
  });

  it.each([0, MAX_PAST_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-6-8')).toThrow(
      `Plant fair test has difficulty 1 to ${String(MAX_PAST_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  });

  it('keeps MAX_DIFFICULTY within past ceiling', () => {
    expect(MAX_DIFFICULTY).toBe(6);
    expect(MAX_PAST_DIFFICULTY).toBe(7);
  });
});
