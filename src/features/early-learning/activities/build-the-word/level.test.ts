import { describe, expect, it } from 'vitest';
import type { Band } from '../../../../core/bands.ts';
import { isLetter, lookAlike, similarSound } from '../../reading/alphabet.ts';
import {
  isDigraph,
  isVowelTeam,
  isWordDecodableAtStep,
  sameGraphemeSound,
  type Grapheme,
} from '../../reading/phonics.ts';
import { generateLevel, lettersOfWord, MAX_DIFFICULTY, spareLetters, TIERS, type BuildTheWordLevel } from './level.ts';
import {
  CLEAN_FOUR_LETTER_WORDS,
  FINAL_E_WORDS,
  hasDigraph,
  LONGER_WORDS,
  SHORT_WORDS,
  VOWEL_TEAM_WORDS,
} from './words.ts';

const SEEDS = Array.from({ length: 300 }, (_, index) => index * 2_861 + 31);

const counts = (tiles: readonly Grapheme[]) => {
  const map = new Map<Grapheme, number>();
  for (const tile of tiles) map.set(tile, (map.get(tile) ?? 0) + 1);
  return map;
};

const isNear = (own: Grapheme, other: Grapheme) =>
  (isLetter(own) && isLetter(other) && (lookAlike(own, other) || similarSound(own, other))) ||
  (isDigraph(own) && isDigraph(other)) ||
  (isVowelTeam(own) && isVowelTeam(other));

/** What makes a round solvable and fair. */
function problems(level: BuildTheWordLevel): string[] {
  const found: string[] = [];
  if (lettersOfWord(level.word).join('') !== level.letters.join('')) found.push('the boxes do not spell the word');
  const tileLetters = level.tiles.map((tile) => tile.letter);
  // Every tile of the word has its own tile, so the word can be built.
  for (const [letter, needed] of counts(level.letters)) {
    if ((counts(tileLetters).get(letter) ?? 0) !== needed) found.push(`not exactly ${String(needed)} ${letter} tiles`);
  }
  // A spare tile fits no box and sounds like no tile of the word.
  for (const letter of tileLetters.filter((each) => !level.letters.includes(each))) {
    if (level.letters.some((own) => sameGraphemeSound(own, letter)))
      found.push(`spare ${letter} says a sound of the word`);
  }
  if (new Set(level.tiles.map((tile) => tile.id)).size !== level.tiles.length) found.push('a tile id repeats');
  const inOrder = tileLetters.filter((letter) => level.letters.includes(letter)).join('');
  if (inOrder === level.letters.join('')) found.push('the tiles already spell the word');
  return found;
}

const spares = (level: BuildTheWordLevel) => level.tiles.length - level.letters.length;

describe('generateLevel', () => {
  it.each([
    [1, 3, 3, true, 0],
    [2, 3, 3, true, 1],
    [3, 3, 3, false, 0],
    [4, 3, 4, false, 1],
    [5, 3, 4, false, 1],
    [6, 3, 4, false, 2],
    [7, 3, 4, false, 2],
    [8, 3, 5, false, 3],
    [9, 4, 5, false, 2],
    [10, 2, 4, false, 2],
  ])(
    'at difficulty %i builds words of %i to %i tiles, guide %s, with %i spare tiles',
    (difficulty, shortest, longest, guide, spare) => {
      const lengths = new Set<number>();
      for (const seed of SEEDS) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        expect(problems(level), `seed ${String(seed)}`).toEqual([]);
        expect(level.guide).toBe(guide);
        expect(spares(level)).toBe(spare);
        lengths.add(level.letters.length);
      }
      expect(Math.min(...lengths)).toBe(shortest);
      expect(Math.max(...lengths)).toBe(longest);
    },
  );

  it.each<[Band, number, number]>([
    ['band-3-5', 1, 3],
    ['band-3-5', 4, 5],
    ['band-6-8', 3, 3],
    ['band-6-8', 8, 8],
    ['band-6-8', 9, 7],
    ['band-6-8', 10, 6],
  ])('in %s at difficulty %i shows at most %i tiles', (band, difficulty, most) => {
    expect(Math.max(...SEEDS.map((seed) => generateLevel(seed, difficulty, band).tiles.length))).toBe(most);
  });

  it.each([
    [6, 1],
    [7, 1],
    [8, 2],
    [9, 1],
    [10, 1],
  ])(
    'at difficulty %i makes %i spare tiles look or sound like a tile of the word when it can',
    (difficulty, wanted) => {
      for (const seed of SEEDS) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        const spareTiles = level.tiles.filter((tile) => !level.letters.includes(tile.letter));
        const near = spareTiles.filter((tile) => level.letters.some((own) => isNear(own, tile.letter)));
        expect(near.length, `seed ${String(seed)}`).toBe(
          Math.min(wanted, spareLetters(level.letters, true).near.length),
        );
      }
    },
  );

  it('keeps spare tiles unlike the word before difficulty 6', () => {
    for (const seed of SEEDS) {
      const level = generateLevel(seed, 5, 'band-6-8');
      for (const tile of level.tiles.filter((each) => !level.letters.includes(each.letter))) {
        expect(level.letters.some((own) => isNear(own, tile.letter))).toBe(false);
      }
    }
  });

  it('gives ages 3 to 5 log and the eight clean four-letter words at difficulty 4', () => {
    expect(SHORT_WORDS).toContain('log');
    expect(SHORT_WORDS.length + CLEAN_FOUR_LETTER_WORDS.length).toBe(25);
    const seen = new Set(SEEDS.map((seed) => generateLevel(seed, 4, 'band-3-5').word));
    for (const word of ['log', ...CLEAN_FOUR_LETTER_WORDS]) {
      expect(seen).toContain(word);
    }
    for (const word of seen) expect(hasDigraph(word)).toBe(false);
  });

  it('uses only words decodable at each tier phonics step', () => {
    for (const [index, tier] of TIERS.entries()) {
      for (const word of tier.words) {
        expect(isWordDecodableAtStep(word, tier.phonicsStep), `tier ${String(index + 1)} word ${word}`).toBe(true);
      }
    }
  });

  it('gives band-6-8 all final-e words at difficulty 9 and all vowel-team words at difficulty 10', () => {
    const seen9 = new Set(SEEDS.map((seed) => generateLevel(seed, 9, 'band-6-8').word));
    for (const word of FINAL_E_WORDS) expect(seen9).toContain(word);
    const seen10 = new Set(SEEDS.map((seed) => generateLevel(seed, 10, 'band-6-8').word));
    for (const word of VOWEL_TEAM_WORDS) expect(seen10).toContain(word);
  });

  it('repeats a round for the same seed', () => {
    expect(generateLevel(3, 7, 'band-6-8')).toEqual(generateLevel(3, 7, 'band-6-8'));
  });

  it.each([0, MAX_DIFFICULTY + 1, 2.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-3-5')).toThrow(/difficulty 1 to 10, not/);
  });
});

describe('spareLetters', () => {
  it('never offers a tile that says a sound of the word, such as k for cat or c for duck', () => {
    const { near, far } = spareLetters(['c', 'a', 't'], true);
    expect([...near, ...far]).not.toContain('k');
    expect([...near, ...far]).not.toContain('q');
    expect([...near, ...far]).not.toContain('c');

    const duck = spareLetters(['d', 'u', 'ck'], true);
    expect([...duck.near, ...duck.far]).not.toContain('c');
    expect([...duck.near, ...duck.far]).not.toContain('k');
    expect([...duck.near, ...duck.far]).not.toContain('q');

    const bee = spareLetters(['b', 'ee'], true);
    expect([...bee.near, ...bee.far]).not.toContain('ea');
  });

  it('puts look-alike and sound-alike letters first only when asked', () => {
    expect(spareLetters(['b', 'e', 'd'], true).near).toEqual(expect.arrayContaining(['p', 'q', 'i', 't']));
    expect(spareLetters(['b', 'e', 'd'], false).near).toEqual([]);
    expect(spareLetters(['b', 'e', 'd'], false).far).not.toContain('p');
  });
});

describe('hasDigraph', () => {
  it('flags digraph and ck words', () => {
    for (const word of SHORT_WORDS) expect(hasDigraph(word), word).toBe(false);
    const flagged = LONGER_WORDS.filter((word) => hasDigraph(word));
    expect(flagged).toEqual(['fish', 'duck', 'ship', 'lock', 'shell', 'truck', 'socks', 'chick', 'sloth', 'shrimp']);
    const regular = LONGER_WORDS.filter((word) => !hasDigraph(word));
    expect(regular).toEqual(['frog', 'crab', 'drum', 'milk', 'nest', 'tent', 'hand', 'sled', 'bell']);
  });
});
