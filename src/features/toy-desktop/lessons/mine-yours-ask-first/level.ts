import { createRandom } from '../../../../core/activityKit/random.ts';
import { isBandAtLeast, type Band } from '../../../../core/bands.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

export const CHOICES = ['share', 'ask', 'keep'] as const;
export type Choice = (typeof CHOICES)[number];

/**
 * Cards about permission and ownership, separate from Secrets stay secret (which is about facts).
 * `share`: yours with nothing private. `ask`: belongs to someone else or shows them. `keep`:
 * shows private home, work, or personal information.
 */
export const CARDS = [
  { id: 'fox-painting', kind: 'share', emoji: 'fox' },
  { id: 'kite-drawing', kind: 'share', emoji: 'kite' },
  { id: 'rainbow-painting', kind: 'share', emoji: 'rainbow' },
  { id: 'boat-drawing', kind: 'share', emoji: 'sailboat' },
  { id: 'sam-drawing', kind: 'ask', emoji: 'crayon' },
  { id: 'friend-photo', kind: 'ask', emoji: 'child' },
  { id: 'maya-story', kind: 'ask', emoji: 'book' },
  { id: 'class-photo', kind: 'ask', emoji: 'school' },
  { id: 'house-number-photo', kind: 'keep', emoji: 'house' },
  { id: 'front-door-photo', kind: 'keep', emoji: 'door' },
  { id: 'mom-work-card', kind: 'keep', emoji: 'woman' },
  { id: 'brother-notes', kind: 'keep', emoji: 'notebook' },
] as const satisfies readonly { id: string; kind: Choice; emoji: EmojiId }[];

export type CardId = (typeof CARDS)[number]['id'];

export function kindOf(card: CardId): Choice {
  const found = CARDS.find((each) => each.id === card);
  if (found === undefined) throw new Error(`mine-yours-ask-first: unknown card ${card}`);
  return found.kind;
}

/** Being more careful than needed is always safe. Sharing what needs permission or keeping is not. */
export function isSafeChoice(card: CardId, choice: Choice): boolean {
  const kind = kindOf(card);
  if (choice === 'keep') return true;
  if (choice === 'ask') return kind !== 'keep';
  return kind === 'share';
}

export const CARD_COUNTS = [3, 4, 4, 5, 6] as const;

export interface MineYoursLevel {
  readonly cards: readonly CardId[];
  /** True for ages 9 to 12: adds the two-screen demo showing sent copies stay after delete. */
  readonly showCopyStep: boolean;
}

export function generateLevel(seed: number, difficulty: number, band: Band): MineYoursLevel {
  const random = createRandom(seed);
  const clamped = Math.min(Math.max(Math.round(difficulty), 1), CARD_COUNTS.length);
  const count = CARD_COUNTS[clamped - 1] ?? CARD_COUNTS[0];
  const guaranteed = CHOICES.map((kind) => random.pick(CARDS.filter((card) => card.kind === kind)));
  const rest = random.sample(
    CARDS.filter((card) => !guaranteed.includes(card)),
    count - guaranteed.length,
  );
  return {
    cards: random.shuffle([...guaranteed, ...rest].map((card) => card.id)),
    showCopyStep: isBandAtLeast(band, 'band-9-12'),
  };
}
