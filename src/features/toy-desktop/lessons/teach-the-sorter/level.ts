import { createRandom } from '../../../../core/activityKit/random.ts';
import { isBandAtLeast, type Band } from '../../../../core/bands.ts';
import type { SorterItemId } from './model.ts';

export interface SorterScenario {
  readonly id: 'yellow-fruit' | 'green-fruit' | 'orange-fruit' | 'yellow-long-fruit';
  readonly starter: readonly SorterItemId[];
  readonly tests: readonly SorterItemId[];
  readonly extras: readonly SorterItemId[];
}

/**
 * Each scenario starts with a single-color fruit set and non-fruits close to one or more unseen
 * test items, so the real nearest-match rule genuinely misses until a missing color example is
 * added from the extra tray.
 */
export const SCENARIOS: readonly SorterScenario[] = [
  {
    id: 'yellow-fruit',
    starter: ['apple', 'strawberry', 'cherries', 'boot', 'book', 'bucket'],
    tests: ['banana', 'lemon', 'orange', 'rock'],
    extras: ['pineapple', 'mango', 'cap'],
  },
  {
    id: 'green-fruit',
    starter: ['apple', 'strawberry', 'cherries', 'clover', 'broccoli', 'book'],
    tests: ['green-apple', 'kiwi', 'orange', 'rock'],
    extras: ['pear', 'spoon', 'cap'],
  },
  {
    id: 'orange-fruit',
    starter: ['apple', 'strawberry', 'cherries', 'carrot', 'pencil', 'bucket'],
    tests: ['orange', 'mango', 'peach', 'book'],
    extras: ['pineapple', 'lemon', 'chair'],
  },
  {
    id: 'yellow-long-fruit',
    starter: ['apple', 'strawberry', 'cherries', 'boot', 'pencil', 'spoon'],
    tests: ['banana', 'lemon', 'pineapple', 'book'],
    extras: ['mango', 'orange', 'rock'],
  },
];

export type MissingChoiceId =
  | 'yellow-fruits'
  | 'green-fruits'
  | 'orange-fruits'
  | 'red-fruits'
  | 'red-non-fruits'
  | 'green-non-fruits'
  | 'orange-non-fruits'
  | 'blue-non-fruits'
  | 'non-fruits';

export interface CompareScenario {
  readonly id: 'compare-yellow' | 'compare-green' | 'compare-orange' | 'compare-red-non-fruit';
  readonly complete: readonly SorterItemId[];
  readonly incomplete: readonly SorterItemId[];
  readonly tests: readonly SorterItemId[];
  readonly answer: MissingChoiceId;
  readonly distractors: readonly [MissingChoiceId, MissingChoiceId];
}

/**
 * Compare scenarios for ages 9 to 12: two training sets tested on the exact same unseen pictures.
 * The real nearest-match model gets 4/4 with `complete` and misses with `incomplete`, letting the
 * child spot what kind of example was left out.
 */
export const COMPARE_SCENARIOS: readonly CompareScenario[] = [
  {
    id: 'compare-yellow',
    complete: ['apple', 'strawberry', 'pineapple', 'mango', 'boot', 'book', 'bucket'],
    incomplete: ['apple', 'strawberry', 'cherries', 'boot', 'book', 'bucket'],
    tests: ['banana', 'lemon', 'orange', 'rock'],
    answer: 'yellow-fruits',
    distractors: ['red-fruits', 'non-fruits'],
  },
  {
    id: 'compare-green',
    complete: ['apple', 'strawberry', 'pear', 'clover', 'broccoli', 'book'],
    incomplete: ['apple', 'strawberry', 'cherries', 'clover', 'broccoli', 'book'],
    tests: ['green-apple', 'kiwi', 'orange', 'rock'],
    answer: 'green-fruits',
    distractors: ['green-non-fruits', 'red-fruits'],
  },
  {
    id: 'compare-orange',
    complete: ['apple', 'strawberry', 'pineapple', 'lemon', 'carrot', 'pencil', 'bucket'],
    incomplete: ['apple', 'strawberry', 'cherries', 'carrot', 'pencil', 'bucket'],
    tests: ['orange', 'mango', 'peach', 'book'],
    answer: 'orange-fruits',
    distractors: ['orange-non-fruits', 'blue-non-fruits'],
  },
  {
    id: 'compare-red-non-fruit',
    complete: ['apple', 'strawberry', 'banana', 'pear', 'balloon', 'book', 'rock'],
    incomplete: ['apple', 'strawberry', 'banana', 'pear', 'book', 'rock', 'bucket'],
    tests: ['rose', 'lemon', 'kiwi', 'cap'],
    answer: 'red-non-fruits',
    distractors: ['red-fruits', 'green-fruits'],
  },
];

export type TeachTheSorterLevel =
  | {
      readonly mode: 'teach';
      readonly scenarioId: SorterScenario['id'];
      readonly starter: readonly SorterItemId[];
      readonly tests: readonly SorterItemId[];
      readonly extras: readonly SorterItemId[];
    }
  | {
      readonly mode: 'compare';
      readonly scenarioId: CompareScenario['id'];
      readonly sorterA: readonly SorterItemId[];
      readonly sorterB: readonly SorterItemId[];
      readonly incompleteSorter: 'A' | 'B';
      readonly tests: readonly SorterItemId[];
      readonly answer: MissingChoiceId;
      readonly choices: readonly MissingChoiceId[];
    };

export function generateLevel(seed: number, difficulty: number, band: Band): TeachTheSorterLevel {
  const random = createRandom(seed);
  const clamped = Math.min(Math.max(Math.round(difficulty), 1), 8);

  if (isBandAtLeast(band, 'band-9-12') && clamped >= 5) {
    const pool = clamped === 5 ? COMPARE_SCENARIOS.slice(0, 2) : COMPARE_SCENARIOS;
    const scenario = random.pick(pool);
    const incompleteOnA = random.next() < 0.5;
    const complete = random.shuffle([...scenario.complete]);
    const incomplete = random.shuffle([...scenario.incomplete]);
    return {
      mode: 'compare',
      scenarioId: scenario.id,
      sorterA: incompleteOnA ? incomplete : complete,
      sorterB: incompleteOnA ? complete : incomplete,
      incompleteSorter: incompleteOnA ? 'A' : 'B',
      tests: random.shuffle([...scenario.tests]),
      answer: scenario.answer,
      choices: random.shuffle([scenario.answer, ...scenario.distractors]),
    };
  }

  const pool = clamped <= 2 ? SCENARIOS.slice(0, 2) : SCENARIOS;
  const scenario = random.pick(pool);
  return {
    mode: 'teach',
    scenarioId: scenario.id,
    starter: random.shuffle([...scenario.starter]),
    tests: random.shuffle([...scenario.tests]),
    extras: random.shuffle([...scenario.extras]),
  };
}
