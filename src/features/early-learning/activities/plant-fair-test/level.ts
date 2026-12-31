import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import {
  EVAL_SCENARIOS,
  RIGHT_CHOICE,
  RUN_SCENARIOS,
  type ChoiceKey,
  type EvalScenarioId,
  type PlantSettings,
  type RunScenarioId,
  type VariableId,
} from './scenarios.ts';

/**
 * Plant fair test:
 * - Levels 1 to 4 (ages 6 to 12): set up Plant B so only one variable changes, predict what will
 *   happen, see both plants two weeks later, and pick what the evidence shows.
 * - Levels 5 to 7 (ages 9 to 12 and past): spot whether a test is fair or unfair and read
 *   repeated-trial results.
 */

export type PlantFairTestLevel =
  | {
      readonly mode: 'run';
      readonly scenarioId: RunScenarioId;
      /** Variables displayed on the setup panel (2 on levels 1-2, 3 on levels 3-4). */
      readonly variables: readonly VariableId[];
      /** Fixed healthy control settings for Plant A. */
      readonly plantA: PlantSettings;
      /** Initial Plant B settings (always starts needing an edit so the child actively sets up a fair test). */
      readonly initialB: PlantSettings;
      /** Shuffled conclusion choices. */
      readonly choices: readonly ChoiceKey[];
    }
  | {
      readonly mode: 'evaluate';
      readonly scenarioId: EvalScenarioId;
      readonly choices: readonly ChoiceKey[];
    };

export const MAX_DIFFICULTY = 6;
export const MAX_PAST_DIFFICULTY = 7;

const ALL_CHOICE_KEYS: readonly ChoiceKey[] = [RIGHT_CHOICE, 'x', 'y'];
const CONTROL_A: PlantSettings = { light: true, water: true, warmth: true };

/** Evaluates whether Plant B forms a fair test for `testVar` against Plant A across `variables`. */
export function evaluateSetup(
  plantA: PlantSettings,
  plantB: PlantSettings,
  variables: readonly VariableId[],
  testVar: VariableId,
): 'fair' | 'no-change' | 'too-many' | 'wrong-variable' {
  const changed = variables.filter((v) => plantA[v] !== plantB[v]);
  if (changed.length === 0) return 'no-change';
  if (changed.length > 1) return 'too-many';
  return changed[0] === testVar ? 'fair' : 'wrong-variable';
}

/** Pure: same seed and difficulty yield the same fair-test investigation. */
export function generateLevel(seed: number, difficulty: number, _band: Band): PlantFairTestLevel {
  if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > MAX_PAST_DIFFICULTY) {
    throw new RangeError(
      `Plant fair test has difficulty 1 to ${String(MAX_PAST_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  }
  const random = createRandom(seed);

  if (difficulty <= 4) {
    const twoVarScenarios = RUN_SCENARIOS.filter((s) => s.testVar === 'light' || s.testVar === 'water');
    const pool = difficulty <= 2 ? twoVarScenarios : RUN_SCENARIOS;
    const scenario = random.pick(pool);
    const variables: readonly VariableId[] = difficulty <= 2 ? ['light', 'water'] : ['light', 'water', 'warmth'];
    // On levels 1 and 3, Plant B starts identical to A (child flips 1 switch).
    // On levels 2 and 4, Plant B starts with an unfair extra change so the child must fix it too.
    let initialB: PlantSettings = { ...CONTROL_A };
    if (difficulty === 2 || difficulty === 4) {
      const otherVar = random.pick(variables.filter((v) => v !== scenario.testVar));
      initialB = { ...CONTROL_A, [scenario.testVar]: false, [otherVar]: false };
    }
    return {
      mode: 'run',
      scenarioId: scenario.id,
      variables,
      plantA: CONTROL_A,
      initialB,
      choices: random.shuffle(ALL_CHOICE_KEYS),
    };
  }

  const evalPool = difficulty === 5 ? EVAL_SCENARIOS.filter((s) => s.kind === 'fairness') : EVAL_SCENARIOS;
  const scenario = random.pick(evalPool);
  return {
    mode: 'evaluate',
    scenarioId: scenario.id,
    choices: random.shuffle(ALL_CHOICE_KEYS),
  };
}
