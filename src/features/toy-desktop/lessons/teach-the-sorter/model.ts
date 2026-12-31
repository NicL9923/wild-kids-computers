import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

export type SortLabel = 'fruit' | 'not-fruit';
type ColorGroup = 'red' | 'yellow' | 'green' | 'orange' | 'purple' | 'blue' | 'gray' | 'brown';

/** Visual numbers in [0, 1], matched to the rendered Fluent Emoji SVGs. */
export interface VisualFeatures {
  readonly r: number;
  readonly g: number;
  readonly b: number;
  /** 0 = long or thin, 0.5 = oval or wedge, 1 = round. */
  readonly shape: number;
  /** 0 = small, 0.5 = medium, 1 = large. */
  readonly size: number;
}

export interface SorterItem {
  readonly id: EmojiId;
  readonly label: SortLabel;
  readonly color: ColorGroup;
  readonly features: VisualFeatures;
}

/**
 * Hand-checked visual features for each bundled emoji picture. Only visual traits appear here so
 * the nearest-match rule has to rely on the examples the child gives it.
 */
export const ITEMS = {
  apple: { label: 'fruit', color: 'red', features: { r: 0.92, g: 0.24, b: 0.28, shape: 0.95, size: 0.5 } },
  strawberry: { label: 'fruit', color: 'red', features: { r: 0.88, g: 0.22, b: 0.36, shape: 0.8, size: 0.3 } },
  cherries: { label: 'fruit', color: 'red', features: { r: 0.9, g: 0.16, b: 0.34, shape: 0.95, size: 0.2 } },
  banana: { label: 'fruit', color: 'yellow', features: { r: 0.96, g: 0.78, b: 0.22, shape: 0.15, size: 0.55 } },
  lemon: { label: 'fruit', color: 'yellow', features: { r: 0.96, g: 0.84, b: 0.28, shape: 0.6, size: 0.45 } },
  mango: { label: 'fruit', color: 'yellow', features: { r: 0.96, g: 0.66, b: 0.24, shape: 0.55, size: 0.55 } },
  pineapple: { label: 'fruit', color: 'yellow', features: { r: 0.92, g: 0.64, b: 0.24, shape: 0.35, size: 0.85 } },
  'green-apple': { label: 'fruit', color: 'green', features: { r: 0.58, g: 0.8, b: 0.24, shape: 0.95, size: 0.5 } },
  pear: { label: 'fruit', color: 'green', features: { r: 0.74, g: 0.8, b: 0.24, shape: 0.6, size: 0.5 } },
  kiwi: { label: 'fruit', color: 'green', features: { r: 0.6, g: 0.76, b: 0.22, shape: 0.95, size: 0.4 } },
  orange: { label: 'fruit', color: 'orange', features: { r: 0.98, g: 0.56, b: 0.18, shape: 0.95, size: 0.55 } },
  peach: { label: 'fruit', color: 'orange', features: { r: 0.96, g: 0.5, b: 0.34, shape: 0.88, size: 0.5 } },
  boot: { label: 'not-fruit', color: 'brown', features: { r: 0.82, g: 0.62, b: 0.32, shape: 0.35, size: 0.7 } },
  book: { label: 'not-fruit', color: 'blue', features: { r: 0.44, g: 0.66, b: 0.92, shape: 0.3, size: 0.8 } },
  bucket: { label: 'not-fruit', color: 'blue', features: { r: 0.26, g: 0.64, b: 0.94, shape: 0.6, size: 0.8 } },
  cap: { label: 'not-fruit', color: 'blue', features: { r: 0.38, g: 0.54, b: 0.94, shape: 0.65, size: 0.55 } },
  rock: { label: 'not-fruit', color: 'gray', features: { r: 0.72, g: 0.72, b: 0.74, shape: 0.8, size: 0.55 } },
  spoon: { label: 'not-fruit', color: 'gray', features: { r: 0.68, g: 0.64, b: 0.74, shape: 0.12, size: 0.45 } },
  chair: { label: 'not-fruit', color: 'brown', features: { r: 0.54, g: 0.32, b: 0.28, shape: 0.3, size: 0.95 } },
  clover: { label: 'not-fruit', color: 'green', features: { r: 0.26, g: 0.72, b: 0.46, shape: 0.7, size: 0.4 } },
  broccoli: { label: 'not-fruit', color: 'green', features: { r: 0.22, g: 0.66, b: 0.44, shape: 0.75, size: 0.55 } },
  pencil: { label: 'not-fruit', color: 'orange', features: { r: 0.94, g: 0.56, b: 0.3, shape: 0.1, size: 0.4 } },
  carrot: { label: 'not-fruit', color: 'orange', features: { r: 0.94, g: 0.52, b: 0.22, shape: 0.2, size: 0.5 } },
  balloon: { label: 'not-fruit', color: 'red', features: { r: 0.88, g: 0.22, b: 0.3, shape: 0.9, size: 0.7 } },
  rose: { label: 'not-fruit', color: 'red', features: { r: 0.87, g: 0.21, b: 0.31, shape: 0.88, size: 0.68 } },
} as const satisfies Partial<Record<EmojiId, Omit<SorterItem, 'id'>>>;

export type SorterItemId = keyof typeof ITEMS;

/** Weight on each visual trait. Color dominates so single-color training clearly shows bias. */
const FEATURE_WEIGHTS: VisualFeatures = {
  r: 1.5,
  g: 1.5,
  b: 1.5,
  shape: 0.55,
  size: 0.25,
};

export interface TrainingExample {
  readonly id: SorterItemId;
  readonly label: SortLabel;
}

export interface Prediction {
  readonly id: SorterItemId;
  readonly truth: SortLabel;
  readonly guess: SortLabel;
  readonly nearestId: SorterItemId;
  readonly distance: number;
  readonly correct: boolean;
}

export function featureDistance(a: VisualFeatures, b: VisualFeatures): number {
  const dr = FEATURE_WEIGHTS.r * (a.r - b.r);
  const dg = FEATURE_WEIGHTS.g * (a.g - b.g);
  const db = FEATURE_WEIGHTS.b * (a.b - b.b);
  const ds = FEATURE_WEIGHTS.shape * (a.shape - b.shape);
  const dz = FEATURE_WEIGHTS.size * (a.size - b.size);
  return Math.sqrt(dr * dr + dg * dg + db * db + ds * ds + dz * dz);
}

function defaultDistanceOf(a: SorterItemId, b: SorterItemId): number {
  return featureDistance(ITEMS[a].features, ITEMS[b].features);
}

/**
 * Deterministic 1-nearest-neighbor classifier. Ties break by lexicographic item id so the output
 * never depends on object order or hidden randomness.
 */
export function classify(
  examples: readonly TrainingExample[],
  testId: SorterItemId,
  distanceOf: (a: SorterItemId, b: SorterItemId) => number = defaultDistanceOf,
): Prediction {
  const first = examples[0];
  if (first === undefined) {
    throw new Error('Cannot classify without at least one training example.');
  }
  const target = ITEMS[testId];
  let bestExample = first;
  let bestDistance = distanceOf(testId, bestExample.id);

  for (const candidate of examples.slice(1)) {
    const dist = distanceOf(testId, candidate.id);
    if (dist < bestDistance || (dist === bestDistance && candidate.id < bestExample.id)) {
      bestExample = candidate;
      bestDistance = dist;
    }
  }

  return {
    id: testId,
    truth: target.label,
    guess: bestExample.label,
    nearestId: bestExample.id,
    distance: bestDistance,
    correct: bestExample.label === target.label,
  };
}

export function evaluate(examples: readonly TrainingExample[], testIds: readonly SorterItemId[]): Prediction[] {
  return testIds.map((id) => classify(examples, id));
}

function findMislabeled(examples: readonly TrainingExample[]): SorterItemId[] {
  return examples.filter((ex) => ITEMS[ex.id].label !== ex.label).map((ex) => ex.id);
}

export function placementSignature(placed: Partial<Readonly<Record<SorterItemId, SortLabel>>>): string {
  return Object.entries(placed)
    .filter((entry): entry is [SorterItemId, SortLabel] => entry[1] !== undefined)
    .toSorted(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([id, label]) => `${id}:${label}`)
    .join(',');
}

export interface HelpfulSuggestion {
  readonly id: SorterItemId;
  readonly label: SortLabel;
  readonly gain: number;
}

/**
 * Evaluates every available tray item using the real classifier and returns the one whose true
 * label yields the largest prediction gain, breaking ties by item id. Returns null when no
 * available item improves the current guesses.
 */
export function suggestHelpfulExample(
  examples: readonly TrainingExample[],
  testIds: readonly SorterItemId[],
  availableIds: readonly SorterItemId[],
): HelpfulSuggestion | null {
  const baseRight = evaluate(examples, testIds).filter((p) => p.correct).length;
  let best: HelpfulSuggestion | null = null;
  for (const id of availableIds) {
    const label = ITEMS[id].label;
    const nextRight = evaluate([...examples, { id, label }], testIds).filter((p) => p.correct).length;
    const gain = nextRight - baseRight;
    if (gain <= 0) continue;
    if (best === null || gain > best.gain || (gain === best.gain && id < best.id)) {
      best = { id, label, gain };
    }
  }
  return best;
}

export type Diagnosis =
  | { readonly kind: 'all-right' }
  | {
      readonly kind: 'check-labels';
      readonly mislabeledIds: readonly SorterItemId[];
      readonly luckyMatch: boolean;
    }
  | { readonly kind: 'try-adding'; readonly itemId: SorterItemId }
  | { readonly kind: 'need-more-examples' };

/**
 * Separates label quality from prediction accuracy. Misplaced examples are flagged even when the
 * guesses happen to come out right by luck. Otherwise, any hint names only an available tray item
 * that actually improves the classifier's predictions.
 */
export function diagnose(
  examples: readonly TrainingExample[],
  predictions: readonly Prediction[],
  availableIds: readonly SorterItemId[] = [],
  testIds: readonly SorterItemId[] = predictions.map((p) => p.id),
): Diagnosis {
  const missed = predictions.filter((p) => !p.correct);
  const mislabeledIds = findMislabeled(examples);
  if (mislabeledIds.length > 0) {
    return { kind: 'check-labels', mislabeledIds, luckyMatch: missed.length === 0 };
  }

  if (missed.length === 0) return { kind: 'all-right' };

  const suggestion = suggestHelpfulExample(examples, testIds, availableIds);
  if (suggestion !== null) {
    return { kind: 'try-adding', itemId: suggestion.id };
  }

  return { kind: 'need-more-examples' };
}
