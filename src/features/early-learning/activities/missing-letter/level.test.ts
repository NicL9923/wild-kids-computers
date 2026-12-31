import { describe, expect, it } from 'vitest';
import { strings as emojiNames } from '../../../../core/strings/shared/emoji.ts';
import { isLetter, lettersOf, VOWELS } from '../../reading/alphabet.ts';
import { graphemesOf, isDigraph, isWordDecodableAtStep, sameGraphemeSound } from '../../reading/phonics.ts';
import {
  confusable,
  generateLevel,
  MAX_DIFFICULTY,
  selectableGaps,
  TIERS,
  unfairChoice,
  type MissingLetterLevel,
} from './level.ts';
import { FOUR_LETTER_WORDS, LONG_WORDS, SHORT_WORDS } from './words.ts';

const SEEDS = Array.from({ length: 300 }, (_, index) => index * 1_597 + 41);

const isVowel = (tile: string) => isLetter(tile) && VOWELS.includes(tile);

/** What makes a round fair: the gap is a sound tile of the word, offered once, and nothing else fits by sound. */
function problems(level: MissingLetterLevel): string[] {
  const found: string[] = [];
  if (emojiNames[level.word].text !== level.letters.join('')) found.push('the tiles do not spell the word');
  if (level.letters[level.gap] !== level.answer) found.push('the answer is not the missing tile');
  if (level.choices.filter((tile) => tile === level.answer).length !== 1) found.push('the answer is not offered once');
  if (new Set(level.choices).size !== level.choices.length) found.push('a tile repeats');
  for (const tile of level.choices) {
    if (sameGraphemeSound(level.answer, tile)) found.push(`${tile} says the same sound as ${level.answer}`);
    if (unfairChoice(level.letters, level.gap, tile)) {
      found.push(`${tile} is an unfair choice for ${level.answer} in ${level.word}`);
    }
    // A vowel gap offers vowels, a consonant or digraph gap offers consonants or digraphs.
    if (isVowel(tile) !== isVowel(level.answer)) found.push(`${tile} is the wrong kind of tile`);
  }
  return found;
}

const near = (level: MissingLetterLevel) => level.choices.filter((tile) => confusable(level.answer, tile)).length;

describe('confusable', () => {
  it.each([
    ['b', 'p', true],
    ['b', 'd', true],
    ['e', 'i', true],
    ['sh', 'ch', true],
    ['o', 'e', false],
    ['m', 's', false],
  ] as const)('counts %s and %s as easy to mix up: %s', (a, b, expected) => {
    expect(confusable(a, b)).toBe(expected);
  });
});

describe('unfairChoice', () => {
  it('blocks c, k, s, ck for x, j for dr, and c, j, ch for tr', () => {
    expect(unfairChoice(lettersOf('box'), 2, 'c')).toBe(true);
    expect(unfairChoice(lettersOf('box'), 2, 'k')).toBe(true);
    expect(unfairChoice(lettersOf('box'), 2, 's')).toBe(true);
    expect(unfairChoice(lettersOf('box'), 2, 'ck')).toBe(true);
    expect(unfairChoice(lettersOf('box'), 2, 't')).toBe(false);
    expect(unfairChoice(lettersOf('drum'), 0, 'j')).toBe(true);
    expect(unfairChoice(lettersOf('drum'), 0, 'b')).toBe(false);
    expect(unfairChoice(graphemesOf('truck'), 0, 'c')).toBe(true);
    expect(unfairChoice(graphemesOf('truck'), 0, 'j')).toBe(true);
    expect(unfairChoice(graphemesOf('truck'), 0, 'ch')).toBe(true);
    expect(unfairChoice(graphemesOf('truck'), 0, 'd')).toBe(false);
    expect(unfairChoice(lettersOf('dog'), 0, 'j')).toBe(false);
    expect(unfairChoice(lettersOf('tent'), 0, 'c')).toBe(false);
  });
});

describe('generateLevel', () => {
  it.each([
    [1, 3, 3, 3],
    [2, 3, 3, 3],
    [3, 3, 3, 3],
    [4, 3, 3, 4],
    [5, 3, 4, 4],
    [6, 3, 4, 4],
    [7, 3, 6, 5],
    [8, 3, 6, 5],
  ])(
    'at difficulty %i uses words of %i to %i tiles and offers %i fair choices',
    (difficulty, shortest, longest, count) => {
      for (const seed of SEEDS) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        expect(problems(level), `seed ${String(seed)}`).toEqual([]);
        expect(level.letters.length).toBeGreaterThanOrEqual(shortest);
        expect(level.letters.length).toBeLessThanOrEqual(longest);
        expect(level.choices).toHaveLength(count);
      }
    },
  );

  it.each([
    [1, 'first', [0]],
    [2, 'last', [2]],
    [3, 'middle vowel', [1]],
    [4, 'any', [0, 1, 2]],
  ] as const)('at difficulty %i leaves out the %s letter', (difficulty, _name, gaps) => {
    const seen = new Set(SEEDS.map((seed) => generateLevel(seed, difficulty, 'band-6-8').gap));
    expect([...seen].toSorted((a, b) => a - b)).toEqual(gaps);
  });

  it('never offers q or x as a wrong letter, though x can be the answer, as in fox', () => {
    const answers = new Set<string>();
    for (let difficulty = 1; difficulty <= MAX_DIFFICULTY; difficulty += 1) {
      for (const seed of SEEDS) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        answers.add(level.answer);
        const wrong = level.choices.filter((tile) => tile !== level.answer);
        expect(wrong).not.toContain('q');
        expect(wrong).not.toContain('x');
      }
    }
    expect(answers).toContain('x');
  });

  it('offers only vowels for the middle vowel', () => {
    for (const seed of SEEDS) {
      for (const tile of generateLevel(seed, 3, 'band-6-8').choices) expect(VOWELS).toContain(tile);
    }
  });

  it('keeps look-alike and sound-alike tiles out until difficulty 6', () => {
    for (const seed of SEEDS) expect(near(generateLevel(seed, 5, 'band-6-8'))).toBe(0);
  });

  it.each([
    [6, 1],
    [8, 2],
  ])('at difficulty %i offers up to %i look-alike or sound-alike tiles', (difficulty, most) => {
    const counts = SEEDS.map((seed) => near(generateLevel(seed, difficulty, 'band-6-8')));
    expect(Math.max(...counts)).toBe(most);
    // Not every tile has two close neighbors; the choice picker test covers the exact count.
    expect(counts.filter((count) => count === most).length).toBeGreaterThan(SEEDS.length / 5);
  });

  it('puts the answer in every position over many rounds', () => {
    const positions = new Set(
      SEEDS.map((seed) => {
        const level = generateLevel(seed, 8, 'band-6-8');
        return level.choices.indexOf(level.answer);
      }),
    );
    expect([...positions].toSorted((a, b) => a - b)).toEqual([0, 1, 2, 3, 4]);
  });

  it('repeats a round for the same seed', () => {
    expect(generateLevel(13, 6, 'band-6-8')).toEqual(generateLevel(13, 6, 'band-6-8'));
  });

  it('blanks digraph chunks (sh, ch, th, ck) as single sound tiles', () => {
    const blankedDigraphs = new Set<string>();
    for (let difficulty = 5; difficulty <= MAX_DIFFICULTY; difficulty += 1) {
      for (const seed of SEEDS) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        if (isDigraph(level.answer)) blankedDigraphs.add(level.answer);
        expect(selectableGaps(level.letters)).toContain(level.gap);
      }
    }
    expect([...blankedDigraphs].toSorted()).toEqual(['ch', 'ck', 'sh', 'th']);
  });

  it('replaces unstressed schwa words and keeps every word tied to its matching emoji name', () => {
    const removed = ['lemon', 'camel', 'panda', 'salad', 'magnet', 'basket'];
    const all = [...SHORT_WORDS, ...FOUR_LETTER_WORDS, ...LONG_WORDS];
    for (const word of removed) expect(all).not.toContain(word);
    for (const word of all) {
      expect(emojiNames[word].text).toBe(word);
      expect(selectableGaps(graphemesOf(word)).length).toBeGreaterThan(0);
    }
    expect(selectableGaps(graphemesOf('fish'))).toEqual([0, 1, 2]);
    expect(selectableGaps(graphemesOf('chick'))).toEqual([0, 1, 2]);
    expect(selectableGaps(graphemesOf('shrimp'))).toEqual([0, 1, 2, 3, 4]);
    expect(selectableGaps(graphemesOf('truck'))).toEqual([0, 1, 2, 3]);
    expect(selectableGaps(graphemesOf('sloth'))).toEqual([0, 1, 2, 3]);
    expect(selectableGaps(graphemesOf('rabbit'))).toEqual([0, 1, 2, 3, 5]);
  });

  it('uses only words decodable at each tier phonics step', () => {
    for (const [index, tier] of TIERS.entries()) {
      for (const word of tier.words) {
        expect(isWordDecodableAtStep(word, tier.phonicsStep), `tier ${String(index + 1)} word ${word}`).toBe(true);
      }
    }
  });

  it.each([0, MAX_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-6-8')).toThrow(/difficulty 1 to 8, not/);
  });
});
