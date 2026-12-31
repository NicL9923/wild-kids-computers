import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { STORIES, type StoryOrderCard } from './stories.ts';

/**
 * Short stories: picks a decodable 4- to 6-page story for the difficulty tier, shuffles its
 * comprehension choices, and on levels 5 and 6 shuffles three story-order cards (first, next,
 * last) so they never start already in order.
 */

export type AnswerKey = 'a' | 'x' | 'y';
export const ANSWER: AnswerKey = 'a';
export const MAX_DIFFICULTY = 6;

export interface ShortStoriesLevel {
  readonly storyId: string;
  readonly answerOrder: readonly [AnswerKey, AnswerKey, AnswerKey];
  /** Shuffled event card ids for levels 5 and 6 (`['first', 'next', 'last']` out of order). */
  readonly cardOrder?: readonly [StoryOrderCard['id'], StoryOrderCard['id'], StoryOrderCard['id']];
}

export function storiesForDifficulty(difficulty: number) {
  if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > MAX_DIFFICULTY) {
    throw new RangeError(`Short stories has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  return STORIES.filter((story) => story.difficulty === difficulty);
}

/** Pure: the same seed and difficulty give the same round in every band. */
export function generateLevel(seed: number, difficulty: number, _band: Band): ShortStoriesLevel {
  const pool = storiesForDifficulty(difficulty);
  const random = createRandom(seed);
  const story = random.pick(pool);
  const shuffled = random.shuffle<AnswerKey>([ANSWER, 'x', 'y']);
  const [a0, a1, a2] = shuffled;
  if (a0 === undefined || a1 === undefined || a2 === undefined) throw new Error('Expected three answers.');
  const answerOrder: readonly [AnswerKey, AnswerKey, AnswerKey] = [a0, a1, a2];

  if (story.orderCards === undefined) {
    return { storyId: story.id, answerOrder };
  }

  let cards = random.shuffle<StoryOrderCard['id']>(['first', 'next', 'last']);
  if (cards[0] === 'first' && cards[1] === 'next' && cards[2] === 'last') {
    cards = ['next', 'first', 'last'];
  }
  const [c0, c1, c2] = cards;
  if (c0 === undefined || c1 === undefined || c2 === undefined) throw new Error('Expected three order cards.');
  return { storyId: story.id, answerOrder, cardOrder: [c0, c1, c2] };
}
