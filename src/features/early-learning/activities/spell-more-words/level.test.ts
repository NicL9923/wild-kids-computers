import { describe, expect, it } from 'vitest';
import {
  graphemeCueForWord,
  graphemeSound,
  isGrapheme,
  isWordDecodableAtStep,
  sameGraphemeSound,
} from '../../reading/phonics.ts';
import { generateLevel, MAX_DIFFICULTY, type SpellMoreWordsLevel } from './level.ts';
import { wordHandle } from './strings.ts';
import { ALL_GRAPHEME_WORDS, ALL_SYLLABLE_WORDS } from './words.ts';

const SEEDS = Array.from({ length: 200 }, (_, index) => index * 2_213 + 19);

function problems(level: SpellMoreWordsLevel): string[] {
  const found: string[] = [];
  if (level.answers.join('') !== level.word) found.push('answers do not spell the word');
  if (new Set(level.tiles.map((tile) => tile.id)).size !== level.tiles.length) found.push('duplicate tile id');
  const values = level.tiles.map((tile) => tile.value);
  for (const ans of level.answers) {
    const needed = level.answers.filter((a) => a === ans).length;
    if (values.filter((v) => v === ans).length !== needed) found.push(`wrong count of "${ans}"`);
  }
  const ownValues = new Set<string>(level.answers);
  const inOrder = values.filter((v) => ownValues.has(v)).join('|');
  if (inOrder === level.answers.join('|')) found.push('tiles already spell the word in order');
  if (level.mode === 'graphemes') {
    const wordCueIds = new Set(level.answers.map((part) => graphemeCueForWord(part, level.word, level.answers).id));
    for (const tile of values.filter((v) => !ownValues.has(v))) {
      if (!isGrapheme(tile)) {
        found.push(`spare ${tile} is not a grapheme`);
        continue;
      }
      if (level.answers.some((own) => sameGraphemeSound(own, tile)) || wordCueIds.has(graphemeSound(tile).id)) {
        found.push(`spare ${tile} shares a sound with the word`);
      }
    }
  }
  return found;
}

describe('spell-more-words lists', () => {
  it('uses only words decodable at their declared phonics step in grapheme tiers', () => {
    const violations: string[] = [];
    for (const item of ALL_GRAPHEME_WORDS) {
      if (!isWordDecodableAtStep(item.word, item.phonicsStep)) {
        violations.push(`${item.word} (step ${String(item.phonicsStep)})`);
      }
    }
    expect(violations).toEqual([]);
  });

  it('has unique words and exact two-syllable splits with spoken strings for every word', () => {
    expect(new Set(ALL_GRAPHEME_WORDS.map((item) => item.word)).size).toBe(ALL_GRAPHEME_WORDS.length);
    expect(new Set(ALL_SYLLABLE_WORDS.map((item) => item.word)).size).toBe(ALL_SYLLABLE_WORDS.length);
    for (const item of ALL_GRAPHEME_WORDS) expect(wordHandle(item.word).text).toBe(item.word);
    for (const item of ALL_SYLLABLE_WORDS) {
      expect(item.syllables.join('')).toBe(item.word);
      expect(wordHandle(item.word).text).toBe(item.word);
    }
  });
});

describe('spell-more-words generateLevel', () => {
  it.each([
    [1, 'graphemes', 1],
    [2, 'graphemes', 1],
    [3, 'graphemes', 2],
    [4, 'graphemes', 2],
    [5, 'graphemes', 2],
    [6, 'syllables', 1],
    [7, 'syllables', 2],
    [8, 'syllables', 2],
    [9, 'syllables', 3],
    [10, 'syllables', 3],
  ] as const)('at difficulty %i generates fair %s rounds with %i spares', (difficulty, mode, spare) => {
    const seen = new Set<string>();
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-6-8');
      expect(level.mode).toBe(mode);
      expect(problems(level), `seed ${String(seed)}`).toEqual([]);
      expect(level.tiles.length - level.answers.length).toBe(spare);
      seen.add(level.word);
    }
    expect(seen.size).toBeGreaterThanOrEqual(10);
  });

  it('repeats a round for the same seed', () => {
    expect(generateLevel(9, 4, 'band-6-8')).toEqual(generateLevel(9, 4, 'band-6-8'));
    expect(generateLevel(9, 7, 'band-6-8')).toEqual(generateLevel(9, 7, 'band-6-8'));
  });

  it.each([0, MAX_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-6-8')).toThrow(/difficulty 1 to 10, not/);
  });
});
