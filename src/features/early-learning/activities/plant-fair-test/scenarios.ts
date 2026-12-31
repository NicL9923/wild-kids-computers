export type VariableId = 'light' | 'water' | 'warmth';

export interface PlantSettings {
  readonly light: boolean;
  readonly water: boolean;
  readonly warmth: boolean;
}

export const RUN_SCENARIO_IDS = [
  'sunlight-beans',
  'water-radish',
  'warmth-sprouts',
  'sunlight-sunflower',
  'water-clover',
  'warmth-peas',
] as const;

export type RunScenarioId = (typeof RUN_SCENARIO_IDS)[number];

export interface RunScenario {
  readonly id: RunScenarioId;
  /** The single variable being tested. */
  readonly testVar: VariableId;
  /**
   * Height in cm after two weeks for Plant A (healthy control) and Plant B (changed variable). A seedling
   * in the dark grows taller than one in the sun: its stem stretches for light, pale and thin.
   */
  readonly heightA: number;
  readonly heightB: number;
  /** Visual look of Plant B after two weeks. */
  readonly outcomeB: 'pale' | 'wilted' | 'tiny';
}

export const RUN_SCENARIOS: readonly RunScenario[] = [
  { id: 'sunlight-beans', testVar: 'light', heightA: 16, heightB: 21, outcomeB: 'pale' },
  { id: 'water-radish', testVar: 'water', heightA: 14, heightB: 4, outcomeB: 'wilted' },
  { id: 'warmth-sprouts', testVar: 'warmth', heightA: 15, heightB: 5, outcomeB: 'tiny' },
  { id: 'sunlight-sunflower', testVar: 'light', heightA: 14, heightB: 19, outcomeB: 'pale' },
  { id: 'water-clover', testVar: 'water', heightA: 12, heightB: 3, outcomeB: 'wilted' },
  { id: 'warmth-peas', testVar: 'warmth', heightA: 17, heightB: 5, outcomeB: 'tiny' },
];

export const EVAL_SCENARIO_IDS = [
  'two-changes',
  'different-plants',
  'fair-water',
  'repeat-trials-light',
  'two-changes-warmth',
  'repeat-trials-water',
] as const;

export type EvalScenarioId = (typeof EVAL_SCENARIO_IDS)[number];

export interface EvalScenario {
  readonly id: EvalScenarioId;
  readonly kind: 'fairness' | 'trials';
  /** For fairness checks: the two plant setups side by side. */
  readonly plantA: PlantSettings;
  readonly plantB: PlantSettings;
  readonly samePlantKind: boolean;
  /** For repeat-trial checks: three pairs of measured heights in cm. */
  readonly trials?: readonly { readonly a: number; readonly b: number }[];
}

export const EVAL_SCENARIOS: readonly EvalScenario[] = [
  {
    id: 'two-changes',
    kind: 'fairness',
    plantA: { light: true, water: true, warmth: true },
    plantB: { light: false, water: false, warmth: true },
    samePlantKind: true,
  },
  {
    id: 'different-plants',
    kind: 'fairness',
    plantA: { light: true, water: true, warmth: true },
    plantB: { light: false, water: true, warmth: true },
    samePlantKind: false,
  },
  {
    id: 'fair-water',
    kind: 'fairness',
    plantA: { light: true, water: true, warmth: true },
    plantB: { light: true, water: false, warmth: true },
    samePlantKind: true,
  },
  {
    id: 'two-changes-warmth',
    kind: 'fairness',
    plantA: { light: true, water: true, warmth: true },
    plantB: { light: true, water: false, warmth: false },
    samePlantKind: true,
  },
  {
    id: 'repeat-trials-light',
    kind: 'trials',
    plantA: { light: true, water: true, warmth: true },
    plantB: { light: false, water: true, warmth: true },
    samePlantKind: true,
    trials: [
      { a: 15, b: 20 },
      { a: 16, b: 22 },
      { a: 14, b: 19 },
    ],
  },
  {
    id: 'repeat-trials-water',
    kind: 'trials',
    plantA: { light: true, water: true, warmth: true },
    plantB: { light: true, water: false, warmth: true },
    samePlantKind: true,
    trials: [
      { a: 12, b: 3 },
      { a: 11, b: 4 },
      { a: 13, b: 3 },
    ],
  },
];

export type ChoiceKey = 'a' | 'x' | 'y';
export const RIGHT_CHOICE: ChoiceKey = 'a';

export type PredictionKey = 'a-taller' | 'b-taller' | 'same';

export function runScenarioById(id: RunScenarioId): RunScenario {
  const found = RUN_SCENARIOS.find((scenario) => scenario.id === id);
  if (found === undefined) throw new Error(`Unknown run scenario ${id}.`);
  return found;
}

export function evalScenarioById(id: EvalScenarioId): EvalScenario {
  const found = EVAL_SCENARIOS.find((scenario) => scenario.id === id);
  if (found === undefined) throw new Error(`Unknown eval scenario ${id}.`);
  return found;
}
