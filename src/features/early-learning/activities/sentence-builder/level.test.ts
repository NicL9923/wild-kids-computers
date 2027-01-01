import { describe, expect, it } from 'vitest';
import type { Band } from '../../../../core/bands.ts';
import { generateLevel, MAX_DIFFICULTY, MAX_OLDER_DIFFICULTY, spareWords, type SentenceBuilderLevel } from './level.ts';
import { isHomophone, JOIN_SENTENCES, OLDER_SENTENCES, SENTENCES, wordsOf } from './sentences.ts';
import { joinerHandle, sentenceHandle } from './strings.ts';

const SEEDS = Array.from({ length: 300 }, (_, index) => index * 1_301 + 43);

/** What makes a younger round solvable and fair. */
function problems(level: SentenceBuilderLevel): string[] {
  if (level.mode !== 'order') return ['expected order mode'];
  const found: string[] = [];
  const sentence = SENTENCES.find((each) => each.id === level.sentence);
  if (sentence === undefined) return ['no such sentence'];
  if (wordsOf(sentence).join(' ') !== level.words.join(' ')) found.push('the places do not spell the sentence');
  const tileWords = level.tiles.map((tile) => tile.word);
  for (const word of level.words) {
    if (tileWords.filter((each) => each === word).length !== 1) found.push(`not exactly one ${word} tile`);
  }
  const own = new Set(level.words.map((word) => word.toLowerCase()));
  for (const word of tileWords.filter((each) => !level.words.includes(each))) {
    if (own.has(word.toLowerCase())) found.push(`spare ${word} fits a place`);
  }
  const inOrder = tileWords.filter((word) => level.words.includes(word)).join(' ');
  if (inOrder === level.words.join(' ')) found.push('the tiles are already in order');
  if (new Set(level.tiles.map((tile) => tile.id)).size !== level.tiles.length) found.push('a tile id repeats');
  return found;
}

/** What makes an ages 9 to 12 ordering round solvable and fair. */
function olderOrderProblems(level: SentenceBuilderLevel): string[] {
  if (level.mode !== 'order') return ['expected order mode'];
  const found: string[] = [];
  const sentence = OLDER_SENTENCES.find((each) => each.id === level.sentence);
  if (sentence === undefined) return ['no such older sentence'];
  if (wordsOf(sentence).join(' ') !== level.words.join(' ')) found.push('the places do not spell the sentence');
  if (level.words.length < 8 || level.words.length > 11) {
    found.push(`word count ${String(level.words.length)} outside 8 to 11`);
  }
  const counts = new Map<string, number>();
  for (const tile of level.tiles) counts.set(tile.word, (counts.get(tile.word) ?? 0) + 1);
  for (const word of level.words) {
    const needed = level.words.filter((each) => each === word).length;
    if ((counts.get(word) ?? 0) < needed) found.push(`missing ${word} tile`);
  }
  if (new Set(level.tiles.map((tile) => tile.id)).size !== level.tiles.length) found.push('a tile id repeats');
  return found;
}

function joinProblems(level: SentenceBuilderLevel): string[] {
  if (level.mode !== 'join') return ['expected join mode'];
  const found: string[] = [];
  const item = JOIN_SENTENCES.find((each) => each.id === level.sentence);
  if (item === undefined) return ['no such join sentence'];
  if (`${level.first} ${level.joiner} ${level.second}` !== item.text) found.push('joined text does not match');
  const values = level.tiles.map((tile) => tile.word);
  if (values.filter((word) => word === level.joiner).length !== 1) found.push('joiner not offered once');
  if (new Set(values).size !== values.length) found.push('duplicate joiner tile');
  return found;
}

describe('generateLevel', () => {
  it.each([
    [1, 3, 3, 0],
    [2, 3, 4, 0],
    [3, 4, 4, 0],
    [4, 4, 5, 0],
    [5, 5, 5, 0],
    [6, 5, 6, 0],
    [7, 6, 6, 0],
    [8, 5, 6, 1],
    [9, 6, 6, 2],
  ])('at difficulty %i builds sentences of %i to %i words with %i spare tiles', (difficulty, fewest, most, spare) => {
    const lengths = new Set<number>();
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-6-8');
      expect(problems(level), `seed ${String(seed)}`).toEqual([]);
      expect(level.tiles.length - level.words.length).toBe(spare);
      lengths.add(level.words.length);
    }
    expect(Math.min(...lengths)).toBe(fewest);
    expect(Math.max(...lengths)).toBe(most);
  });

  it('gives ages 9 to 12 homophone-spare sentences at levels 1-2 and because/but/so joining at levels 3-4', () => {
    expect(OLDER_SENTENCES).toHaveLength(30);
    for (const sentence of OLDER_SENTENCES) {
      const words = wordsOf(sentence);
      expect(words.length, sentence.id).toBeGreaterThanOrEqual(8);
      expect(words.length, sentence.id).toBeLessThanOrEqual(11);
      for (const spare of sentence.spares) {
        const matchesSomeWord = words.some(
          (word) => isHomophone(spare, word) || spare.toLowerCase() === word.toLowerCase(),
        );
        expect(matchesSomeWord, `${sentence.id}: ${spare}`).toBe(true);
      }
    }
    const usedOrder = new Set<string>();
    for (const difficulty of [1, 2]) {
      for (const seed of SEEDS) {
        const level = generateLevel(seed, difficulty, 'band-9-12');
        expect(olderOrderProblems(level), `seed ${String(seed)} diff ${String(difficulty)}`).toEqual([]);
        expect(level.tiles.length).toBeGreaterThan(level.words.length);
        usedOrder.add(level.sentence);
      }
    }
    expect(usedOrder.size).toBe(OLDER_SENTENCES.length);

    expect(JOIN_SENTENCES).toHaveLength(18);
    for (const item of JOIN_SENTENCES) {
      expect(sentenceHandle(item.id).text).toBe(item.text);
      expect(joinerHandle(item.joiner).text).toBe(item.joiner);
      expect(joinerHandle(item.extraDistractor).text).toBe(item.extraDistractor);
    }
    const seenJoin = new Set<string>();
    const seenJoiners = new Set<string>();
    for (const [difficulty, tileCount] of [
      [3, 3],
      [4, 4],
    ] as const) {
      for (const seed of SEEDS) {
        const level = generateLevel(seed, difficulty, 'band-9-12');
        expect(joinProblems(level), `seed ${String(seed)} diff ${String(difficulty)}`).toEqual([]);
        expect(level.tiles).toHaveLength(tileCount);
        seenJoin.add(level.sentence);
        if (level.mode === 'join') seenJoiners.add(level.joiner);
      }
    }
    expect(seenJoin.size).toBe(JOIN_SENTENCES.length);
    expect([...seenJoiners].toSorted()).toEqual(['because', 'but', 'so']);
  });

  it('keeps joining sentences free of cues that make a second joining word sound right', () => {
    const soItems = JOIN_SENTENCES.filter((item) => item.joiner === 'so');
    for (const item of soItems) {
      expect(item.second.toLowerCase(), item.id).not.toContain('instead');
    }
    const stillPond = JOIN_SENTENCES.find((item) => item.id === 'join-pond-but-fish');
    expect(stillPond?.extraDistractor).not.toBe('until');
    for (const item of JOIN_SENTENCES) {
      // Each of these sentences once accepted a second joining word.
      expect(item.text).not.toBe('The puzzle had many pieces, but we finished it together.');
      expect(item.text).not.toBe('We missed the early bus, so we walked down the path instead.');
      expect(item.text).not.toMatch(/^The hiking trail was three miles long/);
      expect(item.text).not.toBe('He closed the window because a cold wind was blowing in.');
      expect(item.text).not.toBe('The jar lid was tight, so I asked Grandpa for help.');
    }
  });

  it.each<[Band, number, number]>([
    ['band-6-8', 1, 3],
    ['band-6-8', 6, 6],
    ['band-9-12', 1, 11],
    ['band-9-12', 3, 3],
    ['band-9-12', 4, 4],
  ])('in %s at difficulty %i shows at most %i tiles', (band, difficulty, most) => {
    expect(Math.max(...SEEDS.map((seed) => generateLevel(seed, difficulty, band).tiles.length))).toBe(most);
  });

  it('uses every younger sentence over many rounds', () => {
    const used = new Set<string>();
    for (let difficulty = 1; difficulty <= MAX_DIFFICULTY; difficulty += 1) {
      for (const seed of SEEDS) used.add(generateLevel(seed, difficulty, 'band-6-8').sentence);
    }
    expect(used.size).toBe(SENTENCES.length);
  });

  it('repeats a round for the same seed', () => {
    expect(generateLevel(8, 3, 'band-9-12')).toEqual(generateLevel(8, 3, 'band-9-12'));
  });

  it.each([0, MAX_DIFFICULTY + 1, 3.5])('rejects difficulty %s for band-6-8', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-6-8')).toThrow(/difficulty 1 to 9, not/);
  });

  it.each([0, MAX_OLDER_DIFFICULTY + 1, 2.5])('rejects difficulty %s for band-9-12', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-9-12')).toThrow(/difficulty 1 to 4, not/);
  });
});

describe('spareWords', () => {
  it('leaves out every word of the sentence in any case, and the lone capital I', () => {
    const spares = spareWords(['The', 'sun', 'is', 'hot']);
    expect(spares).not.toContain('the');
    expect(spares).not.toContain('sun');
    expect(spares).not.toContain('i');
    expect(spares).toContain('dogs');
  });
});
