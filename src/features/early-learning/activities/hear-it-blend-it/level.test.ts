import { describe, expect, it } from 'vitest';
import { strings as emojiNames } from '../../../../core/strings/shared/emoji.ts';
import { soundsOfWord } from '../../reading/phonics.ts';
import { generateLevel, MAX_DIFFICULTY, sameSpokenWord, sharesEdgeSound, type HearItBlendItLevel } from './level.ts';
import { ADVANCED_WORDS, CLEAN_FOUR_WORDS, DIGRAPH_WORDS, HOLDABLE_START_WORDS, SHORT_CVC_WORDS } from './words.ts';

const SEEDS = Array.from({ length: 300 }, (_, index) => index * 3_187 + 19);

function problems(level: HearItBlendItLevel): string[] {
  const found: string[] = [];
  if (level.choices.filter((word) => word === level.answer).length !== 1) {
    found.push('the answer is not offered once');
  }
  if (new Set(level.choices).size !== level.choices.length) found.push('a choice repeats');
  if (level.soundCount !== soundsOfWord(emojiNames[level.answer].text).length) {
    found.push('soundCount does not match spoken phonemes');
  }
  for (const choice of level.choices) {
    if (sameSpokenWord(level.answer, choice)) found.push(`${choice} has the same spoken sounds as ${level.answer}`);
  }
  return found;
}

describe('hear-it-blend-it words', () => {
  it('uses emoji whose spoken names are plain lowercase words', () => {
    const all = [
      ...new Set([
        ...HOLDABLE_START_WORDS,
        ...SHORT_CVC_WORDS,
        ...CLEAN_FOUR_WORDS,
        ...DIGRAPH_WORDS,
        ...ADVANCED_WORDS,
      ]),
    ];
    for (const word of all) {
      expect(emojiNames[word].kind, word).toBe('spoken');
      expect(emojiNames[word].text, word).toMatch(/^[a-z]+$/);
      expect(soundsOfWord(emojiNames[word].text).length, word).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('generateLevel', () => {
  it.each([
    [1, 2],
    [2, 3],
    [3, 3],
    [4, 4],
    [5, 4],
    [6, 4],
  ])('at difficulty %i offers %i fair picture choices', (difficulty, count) => {
    const positions = new Set<number>();
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-6-8');
      expect(problems(level), `seed ${String(seed)}`).toEqual([]);
      expect(level.choices).toHaveLength(count);
      positions.add(level.choices.indexOf(level.answer));
    }
    expect([...positions].toSorted((a, b) => a - b)).toEqual(Array.from({ length: count }, (_, i) => i));
  });

  it('starts level 1 with the holdable-start words', () => {
    const seen = new Set(SEEDS.map((seed) => generateLevel(seed, 1, 'band-3-5').answer));
    for (const word of HOLDABLE_START_WORDS) expect(seen).toContain(word);
    for (const word of seen) expect(HOLDABLE_START_WORDS).toContain(word);
  });

  it('includes close edge-sound distractors at higher levels', () => {
    let closeRounds = 0;
    for (const seed of SEEDS) {
      const level = generateLevel(seed, 3, 'band-3-5');
      if (level.choices.some((word) => sharesEdgeSound(level.answer, word))) closeRounds += 1;
    }
    expect(closeRounds).toBeGreaterThan(SEEDS.length / 2);
  });

  it('repeats a round for the same seed', () => {
    expect(generateLevel(11, 4, 'band-6-8')).toEqual(generateLevel(11, 4, 'band-6-8'));
  });

  it.each([0, MAX_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-3-5')).toThrow(/difficulty 1 to 6, not/);
  });
});
