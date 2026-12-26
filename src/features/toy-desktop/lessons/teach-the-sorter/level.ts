import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';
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

export interface TeachTheSorterLevel {
  readonly scenarioId: SorterScenario['id'];
  readonly starter: readonly SorterItemId[];
  readonly tests: readonly SorterItemId[];
  readonly extras: readonly SorterItemId[];
}

export function generateLevel(seed: number, difficulty: number, _band: Band): TeachTheSorterLevel {
  const random = createRandom(seed);
  const clamped = Math.min(Math.max(Math.round(difficulty), 1), 5);
  const pool = clamped <= 2 ? SCENARIOS.slice(0, 2) : SCENARIOS;
  const scenario = random.pick(pool);
  return {
    scenarioId: scenario.id,
    starter: random.shuffle([...scenario.starter]),
    tests: random.shuffle([...scenario.tests]),
    extras: random.shuffle([...scenario.extras]),
  };
}
