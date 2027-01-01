import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { DEBATE_PASSAGES, EXTENDED_PASSAGES, PASSAGES, TWO_QUESTION_PASSAGES, type PassageId } from './passages.ts';

/**
 * Read and find out:
 * - Levels 1-3 (band-6-8 and band-9-12): illustrated 3-sentence science and fact stories.
 * - Level 4: inference from 3 sentences.
 * - Levels 5-6: 6-sentence passages with 2 varied questions.
 * - Level 7 (past): 150-210 word multi-genre texts with 3 varied questions.
 * - Level 8 (past): two texts that disagree, with 2 comparison questions.
 */

/** The answer is `a`; `x` and `y` are wrong. */
export type AnswerKey = 'a' | 'x' | 'y';

export const ANSWER: AnswerKey = 'a';

export const MAX_YOUNG_READ_DIFFICULTY = 3;
export const MAX_CORE_READ_DIFFICULTY = 6;
export const MAX_READ_DIFFICULTY = PASSAGES.length;

export interface ReadLevel {
  readonly passage: PassageId;
  readonly kind: 'short' | 'long' | 'extended' | 'debate';
  /** The answers for question 1 in screen order. */
  readonly order: readonly AnswerKey[];
  /** The answers for question 2 in screen order, on multi-question passages. */
  readonly order2?: readonly AnswerKey[];
  /** The answers for question 3 in screen order, on level 7 extended texts. */
  readonly order3?: readonly AnswerKey[];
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

  if (EXTENDED_PASSAGES.has(passage)) {
    return {
      passage,
      kind: 'extended',
      order,
      order2: random.shuffle<AnswerKey>([ANSWER, 'x', 'y']),
      order3: random.shuffle<AnswerKey>([ANSWER, 'x', 'y']),
    };
  }
  if (DEBATE_PASSAGES.has(passage)) {
    return {
      passage,
      kind: 'debate',
      order,
      order2: random.shuffle<AnswerKey>([ANSWER, 'x', 'y']),
    };
  }
  if (TWO_QUESTION_PASSAGES.has(passage)) {
    return {
      passage,
      kind: 'long',
      order,
      order2: random.shuffle<AnswerKey>([ANSWER, 'x', 'y']),
    };
  }
  return { passage, kind: 'short', order };
}
