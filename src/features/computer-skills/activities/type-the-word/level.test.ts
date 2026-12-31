import { describe, expect, it } from 'vitest';
import { emojiNames } from '../../../../core/strings/shared/index.ts';
import activity from './activity.ts';
import {
  DICTATION_SENTENCES,
  DICTATION_WORDS,
  generateLevel,
  lettersOf,
  LONG_WORDS,
  MAX_WORD_DIFFICULTY,
  MAX_YOUNG_DIFFICULTY,
  SHORT_WORDS,
  STEPS,
} from './level.ts';
import { dictationHandle } from './strings.ts';

const SEEDS = Array.from({ length: 300 }, (_, index) => index * 7919 + 5);
const DIFFICULTIES = Array.from({ length: MAX_WORD_DIFFICULTY }, (_, index) => index + 1);

describe('generateLevel', () => {
  it.each(DIFFICULTIES)('at difficulty %i gives distinct items from the right pool', (difficulty) => {
    const step = STEPS[difficulty - 1];
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-9-12');
      expect(level.words).toHaveLength(step?.count ?? -1);
      expect(new Set(level.words.map((word) => word.id)).size).toBe(level.words.length);
      expect(level.help).toBe(step?.help);
      expect(level.blind).toBe(step?.blind);
      expect(level.audioOnly).toBe(step?.audioOnly);
    }
  });

  it('keeps picture words matching their emoji names and dictation items matching their spoken strings', () => {
    for (const word of [...SHORT_WORDS, ...LONG_WORDS]) {
      expect(lettersOf(word).join('')).toBe(emojiNames[word].text);
    }
    for (const word of DICTATION_WORDS) {
      expect(dictationHandle(word).text).toBe(word);
      expect(lettersOf(word).join('')).toBe(word);
    }
    for (const sentence of DICTATION_SENTENCES) {
      expect(dictationHandle(sentence.id).text).toBe(sentence.text);
    }
  });

  it('adds words, takes away help, and moves into dictation one small step at a time', () => {
    expect(STEPS.map((step) => `${String(step.count)} ${step.pool} ${step.help} ${String(step.blind)}`)).toEqual([
      '2 short key false',
      '3 short key false',
      '3 mixed key false',
      '3 mixed row false',
      '3 long row false',
      '4 long none true',
      '3 dictation none true',
      '2 sentences none true',
    ]);
  });

  it('keeps short words to three letters and long words to four', () => {
    for (const word of SHORT_WORDS) expect(word).toHaveLength(3);
    for (const word of LONG_WORDS) expect(word).toHaveLength(4);
  });

  it('serves band-6-8 (1..6) and band-9-12 (5..8)', () => {
    expect(activity.kind === 'rounds' ? activity.difficulty['band-6-8'] : undefined).toEqual({
      min: 1,
      max: MAX_YOUNG_DIFFICULTY,
    });
    expect(activity.kind === 'rounds' ? activity.difficulty['band-9-12'] : undefined).toEqual({
      min: 5,
      max: MAX_WORD_DIFFICULTY,
    });
  });

  it('reaches every word in the lists across seeds', () => {
    const seen = new Set(SEEDS.flatMap((seed) => generateLevel(seed, 3, 'band-6-8').words.map((word) => word.id)));
    expect(seen.size).toBe(SHORT_WORDS.length + LONG_WORDS.length);
    const seenDict = new Set(SEEDS.flatMap((seed) => generateLevel(seed, 7, 'band-9-12').words.map((word) => word.id)));
    expect(seenDict.size).toBe(DICTATION_WORDS.length);
    const seenSent = new Set(SEEDS.flatMap((seed) => generateLevel(seed, 8, 'band-9-12').words.map((word) => word.id)));
    expect(seenSent.size).toBe(DICTATION_SENTENCES.length);
  });

  it.each([0, MAX_WORD_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-6-8')).toThrow(/difficulty 1 to 8, not/);
  });
});

describe('lettersOf', () => {
  it('splits a word into letters', () => {
    expect(lettersOf('frog')).toEqual(['f', 'r', 'o', 'g']);
  });

  it.each(['Cat', 'ice cream', 'a1'])('rejects %s, which has something other than small letters', (word) => {
    expect(() => lettersOf(word)).toThrow(/is not plain lower-case letters/);
  });
});
