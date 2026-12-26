import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { PASSAGES, TWO_QUESTION_PASSAGES, type PassageId } from './passages.ts';

/**
 * Read and find out: a short true story, one question, and three answers. The child reads and
 * picks. Difficulty moves from a fact said in one sentence, to joining two sentences, to saying
 * why, to working out what follows, to longer passages with main-idea and vocabulary questions.
 */

/** The answer is `a`; `x` and `y` are wrong. */
export type AnswerKey = 'a' | 'x' | 'y';

export const ANSWER: AnswerKey = 'a';

export const MAX_READ_DIFFICULTY = PASSAGES.length;

export interface ReadLevel {
  readonly passage: PassageId;
  /** The answers for question 1 in screen order. */
  readonly order: readonly AnswerKey[];
  /** The answers for question 2 in screen order, on two-question passages. */
  readonly order2?: readonly AnswerKey[];
}

/** The passages of a difficulty. Throws outside 1 to MAX_READ_DIFFICULTY. */
export function passagesFor(difficulty: number): readonly PassageId[] {
  const passages = PASSAGES[difficulty - 1];
  if (!Number.isInteger(difficulty) || passages === undefined) {
    throw new RangeError(
      `Read and find out has difficulty 1 to ${String(MAX_READ_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  }
  return passages;
}

/** Pure: the same seed, difficulty, and band give the same round. */
export function generateLevel(seed: number, difficulty: number, _band: Band): ReadLevel {
  const passages = passagesFor(difficulty);
  const random = createRandom(seed);
  const passage = random.pick(passages);
  const order = random.shuffle<AnswerKey>([ANSWER, 'x', 'y']);
  if (!TWO_QUESTION_PASSAGES.has(passage)) return { passage, order };
  return { passage, order, order2: random.shuffle<AnswerKey>([ANSWER, 'x', 'y']) };
}
