import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';

export type Verdict = 'real' | 'made-up' | 'not-sure';
export type ClueId = 'sender' | 'elsewhere' | 'grownup';

export const VERDICTS: readonly Verdict[] = ['real', 'made-up', 'not-sure'];
export const CLUE_IDS: readonly ClueId[] = ['sender', 'elsewhere', 'grownup'];

export type CardId =
  | 'giant-fox'
  | 'flying-turtle'
  | 'purple-penguin'
  | 'rainbow-arc'
  | 'owl-head-turn'
  | 'floating-iceberg'
  | 'meadow-glow'
  | 'double-tree'
  | 'missing-park-duck';

export interface PictureCard {
  readonly id: CardId;
  readonly verdict: Verdict;
}

export const CARDS: readonly PictureCard[] = [
  { id: 'giant-fox', verdict: 'made-up' },
  { id: 'flying-turtle', verdict: 'made-up' },
  { id: 'purple-penguin', verdict: 'made-up' },
  { id: 'rainbow-arc', verdict: 'real' },
  { id: 'owl-head-turn', verdict: 'real' },
  { id: 'floating-iceberg', verdict: 'real' },
  { id: 'meadow-glow', verdict: 'not-sure' },
  { id: 'double-tree', verdict: 'not-sure' },
  { id: 'missing-park-duck', verdict: 'not-sure' },
];

export interface IsItRealLevel {
  readonly cards: readonly CardId[];
}

export function verdictOf(cardId: CardId): Verdict {
  const found = CARDS.find((card) => card.id === cardId);
  if (found === undefined) throw new Error(`is-it-real: unknown card "${cardId}"`);
  return found.verdict;
}

function clampDifficulty(difficulty: number): number {
  return Math.min(Math.max(Math.round(difficulty), 1), 5);
}

/**
 * Generates a balanced mix of cards. Level 1 starts gently with clear real/made-up cards; higher
 * levels always include "not sure yet" so the child learns to stop when clues do not settle it.
 */
export function generateLevel(seed: number, difficulty: number, band: Band): IsItRealLevel {
  const random = createRandom(seed);
  const clamped = clampDifficulty(difficulty);
  const madeUp = random.shuffle(CARDS.filter((card) => card.verdict === 'made-up'));
  const real = random.shuffle(CARDS.filter((card) => card.verdict === 'real'));
  const notSure = random.shuffle(CARDS.filter((card) => card.verdict === 'not-sure'));

  if (band === 'band-6-8' && clamped <= 1) {
    const first = random.pick([madeUp[0], real[0]]);
    return { cards: first === undefined ? [] : [first.id] };
  }
  if (clamped <= 2) {
    const picks = [notSure[0], random.pick([madeUp[0], real[0]])].filter(
      (card): card is PictureCard => card !== undefined,
    );
    return { cards: random.shuffle(picks).map((card) => card.id) };
  }
  if (clamped <= 4) {
    const picks = [madeUp[0], real[0], notSure[0]].filter((card): card is PictureCard => card !== undefined);
    return { cards: random.shuffle(picks).map((card) => card.id) };
  }
  const extra = random.pick([madeUp[1], real[1], notSure[1]]);
  const picks = [madeUp[0], real[0], notSure[0], extra].filter((card): card is PictureCard => card !== undefined);
  return { cards: random.shuffle(picks).map((card) => card.id) };
}
