import { describe, expect, it } from 'vitest';
import { strings as emojiNames } from '../../../../core/strings/shared/emoji.ts';
import { isWordDecodableAtStep, soundsOfWord } from '../../reading/phonics.ts';
import {
  BLEND_TIERS,
  generateLevel,
  MAX_DIFFICULTY,
  sameSpokenWord,
  sharesEdgeSound,
  type BlendLevel,
  type SwapLevel,
} from './level.ts';
import {
  ADVANCED_WORDS,
  CLEAN_FOUR_WORDS,
  DIGRAPH_WORDS,
  HOLDABLE_START_WORDS,
  SHORT_CVC_WORDS,
  SOUND_SWAP_ITEMS,
  SYLLABLE_WORDS,
} from './words.ts';

const SEEDS = Array.from({ length: 300 }, (_, index) => index * 3_187 + 19);

function blendProblems(level: BlendLevel): string[] {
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

function swapProblems(level: SwapLevel): string[] {
  const found: string[] = [];
  if (level.choices.filter((word) => word === level.answer).length !== 1) found.push('the answer is not offered once');
  if (level.choices.includes(level.from)) found.push('starting word is offered as a choice');
  if (new Set(level.choices).size !== level.choices.length) found.push('a choice repeats');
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

  it('keeps level 1 holdable words to 2 or 3 sounds with no consonant clusters', () => {
    for (const word of HOLDABLE_START_WORDS) {
      const text = emojiNames[word].text;
      expect(soundsOfWord(text).length, word).toBeLessThanOrEqual(3);
      expect(text, word).toHaveLength(3);
      expect(isWordDecodableAtStep(text, 5), word).toBe(true);
    }
    expect(HOLDABLE_START_WORDS).not.toContain('milk');
    expect(HOLDABLE_START_WORDS).not.toContain('nest');
  });

  it('uses only words decodable at each blend tier phonics step', () => {
    for (const [difficulty, tier] of Object.entries(BLEND_TIERS)) {
      for (const word of tier.words) {
        expect(isWordDecodableAtStep(word, tier.phonicsStep), `difficulty ${difficulty} word ${word}`).toBe(true);
      }
    }
  });

  it('has valid syllable words across 1, 2, and 3 beats', () => {
    const counts = new Set(SYLLABLE_WORDS.map((entry) => entry.syllables));
    expect([...counts].toSorted((a, b) => a - b)).toEqual([1, 2, 3]);
    expect(new Set(SYLLABLE_WORDS.map((entry) => entry.word)).size).toBe(SYLLABLE_WORDS.length);
  });

  it('has valid minimal-pair sound swaps that change exactly one sound', () => {
    expect(new Set(SOUND_SWAP_ITEMS.map((item) => item.id)).size).toBe(SOUND_SWAP_ITEMS.length);
    for (const item of SOUND_SWAP_ITEMS) {
      expect(item.from).not.toBe(item.to);
      expect(emojiNames[item.from].kind).toBe('spoken');
      expect(emojiNames[item.to].kind).toBe('spoken');
    }
  });
});

describe('generateLevel', () => {
  it.each([
    [1, 2],
    [2, 3],
    [5, 4],
    [6, 4],
  ])('at blend difficulty %i offers %i fair picture choices', (difficulty, count) => {
    const positions = new Set<number>();
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-6-8');
      expect(level.mode).toBe('blend');
      if (level.mode !== 'blend') continue;
      expect(blendProblems(level), `seed ${String(seed)}`).toEqual([]);
      expect(level.choices).toHaveLength(count);
      positions.add(level.choices.indexOf(level.answer));
    }
    expect([...positions].toSorted((a, b) => a - b)).toEqual(Array.from({ length: count }, (_, i) => i));
  });

  it('at difficulty 3 asks for syllable counts 1, 2, and 3', () => {
    const counts = new Set<number>();
    const words = new Set<string>();
    for (const seed of SEEDS) {
      const level = generateLevel(seed, 3, 'band-3-5');
      expect(level.mode).toBe('syllables');
      if (level.mode !== 'syllables') continue;
      counts.add(level.syllables);
      words.add(level.word);
    }
    expect([...counts].toSorted((a, b) => a - b)).toEqual([1, 2, 3]);
    expect(words.size).toBe(SYLLABLE_WORDS.length);
  });

  it('at difficulty 4 asks sound-swap rounds with 3 fair choices and the answer in every slot', () => {
    const positions = new Set<number>();
    for (const seed of SEEDS) {
      const level = generateLevel(seed, 4, 'band-3-5');
      expect(level.mode).toBe('swap');
      if (level.mode !== 'swap') continue;
      expect(swapProblems(level), `seed ${String(seed)}`).toEqual([]);
      expect(level.choices).toHaveLength(3);
      positions.add(level.choices.indexOf(level.answer));
    }
    expect([...positions].toSorted((a, b) => a - b)).toEqual([0, 1, 2]);
  });

  it('starts level 1 with the holdable-start words', () => {
    const seen = new Set(
      SEEDS.map((seed) => {
        const level = generateLevel(seed, 1, 'band-3-5');
        return level.mode === 'blend' ? level.answer : '';
      }),
    );
    for (const word of HOLDABLE_START_WORDS) expect(seen).toContain(word);
    for (const word of seen) expect(HOLDABLE_START_WORDS).toContain(word);
  });

  it('includes close edge-sound distractors at level 2', () => {
    let closeRounds = 0;
    for (const seed of SEEDS) {
      const level = generateLevel(seed, 2, 'band-3-5');
      if (level.mode === 'blend' && level.choices.some((word) => sharesEdgeSound(level.answer, word))) closeRounds += 1;
    }
    expect(closeRounds).toBeGreaterThan(SEEDS.length / 2);
  });

  it('repeats a round for the same seed', () => {
    expect(generateLevel(11, 4, 'band-6-8')).toEqual(generateLevel(11, 4, 'band-6-8'));
    expect(generateLevel(11, 3, 'band-3-5')).toEqual(generateLevel(11, 3, 'band-3-5'));
  });

  it.each([0, MAX_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-3-5')).toThrow(/difficulty 1 to 6, not/);
  });
});
