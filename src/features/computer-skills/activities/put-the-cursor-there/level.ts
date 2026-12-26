import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

type CursorMode = 'gap' | 'sentence-gap' | 'replace-word';

export interface CursorItem {
  readonly id: string;
  readonly start: string;
  readonly target: string;
  readonly emoji: EmojiId;
  readonly mode: CursorMode;
}

export interface CursorLevel {
  readonly id: string;
  readonly start: string;
  readonly target: string;
  readonly emoji: EmojiId;
  readonly mode: CursorMode;
  /** Where the caret starts inside `start`, always away from the spot to edit. */
  readonly caret: number;
  /** The index inside `start` where the missing letter goes (or where the replaced word begins). */
  readonly spot: number;
}

export const DONE_PAUSE_MS = 1200;

export const GAP_WORDS: readonly CursorItem[] = [
  { id: 'cat', start: 'ct', target: 'cat', emoji: 'cat', mode: 'gap' },
  { id: 'dog', start: 'dg', target: 'dog', emoji: 'dog', mode: 'gap' },
  { id: 'sun', start: 'sn', target: 'sun', emoji: 'sun', mode: 'gap' },
  { id: 'bus', start: 'bs', target: 'bus', emoji: 'bus', mode: 'gap' },
  { id: 'pig', start: 'pg', target: 'pig', emoji: 'pig', mode: 'gap' },
  { id: 'hat', start: 'ht', target: 'hat', emoji: 'top-hat', mode: 'gap' },
  { id: 'bug', start: 'bg', target: 'bug', emoji: 'ladybug', mode: 'gap' },
  { id: 'fox', start: 'fx', target: 'fox', emoji: 'fox', mode: 'gap' },
  { id: 'bed', start: 'bd', target: 'bed', emoji: 'bed', mode: 'gap' },
  { id: 'red', start: 'rd', target: 'red', emoji: 'apple', mode: 'gap' },
];

export const SENTENCE_GAPS: readonly CursorItem[] = [
  { id: 'big-cat', start: 'a bg cat', target: 'a big cat', emoji: 'cat', mode: 'sentence-gap' },
  { id: 'red-bus', start: 'a rd bus', target: 'a red bus', emoji: 'bus', mode: 'sentence-gap' },
  { id: 'hot-sun', start: 'the ht sun', target: 'the hot sun', emoji: 'sun', mode: 'sentence-gap' },
  { id: 'my-dog', start: 'my dg runs', target: 'my dog runs', emoji: 'dog', mode: 'sentence-gap' },
  { id: 'fun-hat', start: 'a fn hat', target: 'a fun hat', emoji: 'top-hat', mode: 'sentence-gap' },
];

export const REPLACE_ITEMS: readonly CursorItem[] = [
  { id: 'swap-cat', start: 'a cute dog', target: 'a cute cat', emoji: 'cat', mode: 'replace-word' },
  { id: 'swap-sun', start: 'the bright moon', target: 'the bright sun', emoji: 'sun', mode: 'replace-word' },
  { id: 'swap-bus', start: 'ride the bike', target: 'ride the bus', emoji: 'bus', mode: 'replace-word' },
  { id: 'swap-fox', start: 'the sly wolf', target: 'the sly fox', emoji: 'fox', mode: 'replace-word' },
  { id: 'swap-bug', start: 'find the ant', target: 'find the bug', emoji: 'ladybug', mode: 'replace-word' },
];

function firstDiff(start: string, target: string): number {
  const len = Math.min(start.length, target.length);
  for (let i = 0; i < len; i += 1) {
    if (start[i] !== target[i]) return i;
  }
  return len;
}

export function generateLevel(seed: number, difficulty: number, _band: Band): CursorLevel {
  if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > 7) {
    throw new RangeError(`Put the cursor there has difficulty 1 to 7, not ${String(difficulty)}.`);
  }
  const random = createRandom(seed);
  const pool = difficulty <= 3 ? GAP_WORDS : difficulty <= 5 ? SENTENCE_GAPS : REPLACE_ITEMS;
  const item = random.pick(pool);
  const caret = item.mode === 'replace-word' ? 0 : item.start.length;
  return {
    id: item.id,
    start: item.start,
    target: item.target,
    emoji: item.emoji,
    mode: item.mode,
    caret,
    spot: firstDiff(item.start, item.target),
  };
}
