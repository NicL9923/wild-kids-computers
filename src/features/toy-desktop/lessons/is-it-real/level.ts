import { createRandom } from '../../../../core/activityKit/random.ts';
import { isBandAtLeast, type Band } from '../../../../core/bands.ts';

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
  | 'missing-park-duck'
  | 'park-closed-rumor'
  | 'glowing-ocean-waves'
  | 'pink-lake-edited'
  | 'rare-white-squirrel';

export interface PictureCard {
  readonly id: CardId;
  readonly verdict: Verdict;
  /** True when the three clues do not all point one way, so weighing at least two clues matters. */
  readonly conflicting: boolean;
}

export const CARDS: readonly PictureCard[] = [
  { id: 'giant-fox', verdict: 'made-up', conflicting: false },
  { id: 'flying-turtle', verdict: 'made-up', conflicting: false },
  { id: 'purple-penguin', verdict: 'made-up', conflicting: false },
  { id: 'rainbow-arc', verdict: 'real', conflicting: false },
  { id: 'owl-head-turn', verdict: 'real', conflicting: false },
  { id: 'floating-iceberg', verdict: 'real', conflicting: false },
  { id: 'meadow-glow', verdict: 'not-sure', conflicting: false },
  { id: 'double-tree', verdict: 'not-sure', conflicting: false },
  { id: 'missing-park-duck', verdict: 'not-sure', conflicting: false },
  { id: 'park-closed-rumor', verdict: 'not-sure', conflicting: true },
  { id: 'glowing-ocean-waves', verdict: 'real', conflicting: true },
  { id: 'pink-lake-edited', verdict: 'made-up', conflicting: true },
  { id: 'rare-white-squirrel', verdict: 'not-sure', conflicting: true },
];

export interface IsItRealLevel {
  readonly cards: readonly CardId[];
}

export function cardOf(cardId: CardId): PictureCard {
  const found = CARDS.find((card) => card.id === cardId);
  if (found === undefined) throw new Error(`is-it-real: unknown card "${cardId}"`);
  return found;
}

export function verdictOf(cardId: CardId): Verdict {
  return cardOf(cardId).verdict;
}

export function minCluesFor(cardId: CardId): 1 | 2 {
  return cardOf(cardId).conflicting ? 2 : 1;
}

function clampDifficulty(difficulty: number): number {
  return Math.min(Math.max(Math.round(difficulty), 1), 7);
}

/**
 * Generates a balanced mix of cards. Level 1 starts gently with clear real/made-up cards; level 2
 * brings in "not sure yet"; ages 9 to 12 from level 4 upward bring in conflicting clues where a
 * trusted sender can disagree with a missing or contradicting second source.
 */
export function generateLevel(seed: number, difficulty: number, band: Band): IsItRealLevel {
  const random = createRandom(seed);
  const clamped = clampDifficulty(difficulty);
  const older = isBandAtLeast(band, 'band-9-12');
  const clearMadeUp = random.shuffle(CARDS.filter((card) => !card.conflicting && card.verdict === 'made-up'));
  const clearReal = random.shuffle(CARDS.filter((card) => !card.conflicting && card.verdict === 'real'));
  const clearNotSure = random.shuffle(CARDS.filter((card) => !card.conflicting && card.verdict === 'not-sure'));
  const conflicting = random.shuffle(CARDS.filter((card) => card.conflicting));

  if (!older && clamped <= 1) {
    const first = random.pick([clearMadeUp[0], clearReal[0]]);
    return { cards: first === undefined ? [] : [first.id] };
  }
  if (clamped <= 2) {
    const picks = [clearNotSure[0], random.pick([clearMadeUp[0], clearReal[0]])].filter(
      (card): card is PictureCard => card !== undefined,
    );
    return { cards: random.shuffle(picks).map((card) => card.id) };
  }
  if (!older || clamped === 3) {
    const picks = [clearMadeUp[0], clearReal[0], clearNotSure[0]].filter(
      (card): card is PictureCard => card !== undefined,
    );
    return { cards: random.shuffle(picks).map((card) => card.id) };
  }
  if (clamped === 4) {
    // One conflicting card plus two other verdicts so all three verdict kinds stay represented.
    const conflict = conflicting[0];
    if (conflict === undefined) return { cards: [] };
    const others = (['made-up', 'real', 'not-sure'] as const)
      .filter((v) => v !== conflict.verdict)
      .map((v) => (v === 'made-up' ? clearMadeUp[0] : v === 'real' ? clearReal[0] : clearNotSure[0]));
    const picks = [conflict, ...others].filter((card): card is PictureCard => card !== undefined);
    return { cards: random.shuffle(picks).map((card) => card.id) };
  }
  if (clamped === 5) {
    // Two conflicting cards plus clear cards covering all three verdicts (4 total).
    const conflictReal = CARDS.find((c) => c.id === 'glowing-ocean-waves');
    const conflictMadeUp = CARDS.find((c) => c.id === 'pink-lake-edited');
    const conflictUnsure = random.pick(conflicting.filter((c) => c.verdict === 'not-sure'));
    const chosenConflicts = random
      .shuffle([conflictReal, conflictMadeUp, conflictUnsure].filter((c): c is PictureCard => c !== undefined))
      .slice(0, 2);
    const have = new Set(chosenConflicts.map((c) => c.verdict));
    const missing = (['made-up', 'real', 'not-sure'] as const)
      .filter((v) => !have.has(v))
      .map((v) => (v === 'made-up' ? clearMadeUp[0] : v === 'real' ? clearReal[0] : clearNotSure[0]));
    const filler = random.pick([clearMadeUp[1], clearReal[1], clearNotSure[1]]);
    const picks = [...chosenConflicts, ...missing, filler]
      .filter((card): card is PictureCard => card !== undefined)
      .slice(0, 4);
    return { cards: random.shuffle(picks).map((card) => card.id) };
  }
  // Levels 6 and 7 (past): all four conflicting-clue cards, covering real, made-up, and not-sure.
  const count = clamped === 6 ? 3 : 4;
  if (count === 3) {
    const conflictReal = CARDS.find((c) => c.id === 'glowing-ocean-waves');
    const conflictMadeUp = CARDS.find((c) => c.id === 'pink-lake-edited');
    const conflictUnsure = random.pick(conflicting.filter((c) => c.verdict === 'not-sure'));
    const picks = [conflictReal, conflictMadeUp, conflictUnsure].filter(
      (card): card is PictureCard => card !== undefined,
    );
    return { cards: random.shuffle(picks).map((card) => card.id) };
  }
  return { cards: conflicting.map((card) => card.id) };
}
