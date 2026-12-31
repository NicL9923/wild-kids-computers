import { isBandAtLeast, type Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { OLDER_SENTENCES, SENTENCES, wordsOf, type Sentence, type SentenceId } from './sentences.ts';

/**
 * Sentence builder: the child hears a sentence and puts its word tiles in order. For ages 6 to
 * 8, difficulty lengthens the sentence from three words to six, then adds spare words from other
 * sentences. Ages 9 to 12 get their own bank of eight- to eleven-word sentences with sound-alike
 * spare tiles.
 */

interface Tier {
  /** The fewest and most words. */
  readonly words: readonly [number, number];
  readonly spare: number;
  readonly older?: boolean;
}

/** One entry per difficulty, 1 first. */
const TIERS: readonly Tier[] = [
  { words: [3, 3], spare: 0 },
  { words: [3, 4], spare: 0 },
  { words: [4, 4], spare: 0 },
  { words: [4, 5], spare: 0 },
  { words: [5, 5], spare: 0 },
  { words: [5, 6], spare: 0 },
  { words: [6, 6], spare: 0 },
  { words: [5, 6], spare: 1 },
  { words: [6, 6], spare: 2 },
];

/** Separate bank for ages 9 to 12 (difficulties 1 to 4): 8 to 11 words with sound-alike spares. */
const OLDER_TIERS: readonly Tier[] = [
  { words: [8, 9], spare: 1, older: true },
  { words: [9, 10], spare: 1, older: true },
  { words: [9, 10], spare: 2, older: true },
  { words: [8, 11], spare: 2, older: true },
];

export const MAX_DIFFICULTY = TIERS.length;
export const MAX_OLDER_DIFFICULTY = OLDER_TIERS.length;

type TileId = `word-${number}`;

export interface WordTile {
  readonly id: TileId;
  readonly word: string;
}

export interface SentenceBuilderLevel {
  readonly sentence: SentenceId;
  readonly picture: Sentence['picture'];
  /** The words in order: place n takes words[n]. */
  readonly words: readonly string[];
  /** The tiles in screen order: one per word, and the spares. */
  readonly tiles: readonly WordTile[];
}

function tierFor(difficulty: number, band: Band): Tier {
  const list = isBandAtLeast(band, 'band-9-12') ? OLDER_TIERS : TIERS;
  const max = list.length;
  const tier = list[difficulty - 1];
  if (!Number.isInteger(difficulty) || tier === undefined) {
    throw new RangeError(`Sentence builder has difficulty 1 to ${String(max)}, not ${String(difficulty)}.`);
  }
  return tier;
}

/**
 * Words from other sentences that can be spare tiles: none that is in this sentence in any case,
 * so a spare never fits a place.
 */
export function spareWords(words: readonly string[]): string[] {
  const own = new Set(words.map((word) => word.toLowerCase()));
  const all = SENTENCES.flatMap((sentence) => wordsOf(sentence).map((word) => word.toLowerCase()));
  return [...new Set(all)].filter((word) => !own.has(word) && word !== 'i');
}

function shuffleOutOfOrder(
  random: ReturnType<typeof createRandom>,
  words: readonly string[],
  spares: readonly string[],
): string[] {
  let order = random.shuffle([...words, ...spares]);
  // Tiles already in sentence order leave nothing to build: swap the sentence's first two words.
  const ofSentence = order.flatMap((word, index) => (words.includes(word) ? [index] : []));
  const [first, second] = ofSentence;
  const [firstWord, secondWord] = words;
  const inOrder = ofSentence.map((index) => order[index]).join(' ') === words.join(' ');
  if (inOrder && first !== undefined && second !== undefined && firstWord && secondWord) {
    order = order.with(first, secondWord).with(second, firstWord);
  }
  return order;
}

/** Pure: the same seed, difficulty, and band give the same round. */
export function generateLevel(seed: number, difficulty: number, band: Band): SentenceBuilderLevel {
  const tier = tierFor(difficulty, band);
  const random = createRandom(seed);
  const [fewest, most] = tier.words;
  if (tier.older === true) {
    const pool = OLDER_SENTENCES.filter((each) => {
      const count = wordsOf(each).length;
      return count >= fewest && count <= most;
    });
    const sentence = random.pick(pool);
    const words = wordsOf(sentence);
    const spares =
      sentence.spares.length <= tier.spare ? [...sentence.spares] : random.sample(sentence.spares, tier.spare);
    const order = shuffleOutOfOrder(random, words, spares);
    return {
      sentence: sentence.id,
      picture: sentence.picture,
      words,
      tiles: order.map((word, index): WordTile => ({ id: `word-${index}`, word })),
    };
  }
  const sentence = random.pick(
    SENTENCES.filter((each) => {
      const count = wordsOf(each).length;
      return count >= fewest && count <= most;
    }),
  );
  const words = wordsOf(sentence);
  const order = shuffleOutOfOrder(random, words, random.sample(spareWords(words), tier.spare));
  return {
    sentence: sentence.id,
    picture: sentence.picture,
    words,
    tiles: order.map((word, index): WordTile => ({ id: `word-${index}`, word })),
  };
}
