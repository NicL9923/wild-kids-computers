import { describe, expect, it } from 'vitest';
import { generateLevel, MAX_READ_DIFFICULTY, passagesFor } from './level.ts';
import { PASSAGES } from './passages.ts';
import { strings } from './strings.ts';

const SEEDS = Array.from({ length: 300 }, (_, index) => index * 7_919 + 11);
const DIFFICULTIES = [1, 2, 3, 4];
const ids = PASSAGES.flat();
const words = (text: string) => text.split(/\s+/).length;

describe('the passages', () => {
  it('number at least 24, each used once', () => {
    expect(ids.length).toBeGreaterThanOrEqual(24);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('keep every sentence, question, and reason to twenty words', () => {
    const long = ids.flatMap((id) =>
      ([`${id}-1`, `${id}-2`, `${id}-3`, `${id}-q`, `${id}-why`] as const)
        .map((key) => strings[key].text)
        .filter((text) => words(text) > 20),
    );
    expect(long).toEqual([]);
  });

  it('give each question three different answers', () => {
    const same = ids.filter(
      (id) => new Set((['a', 'x', 'y'] as const).map((key) => strings[`${id}-${key}`].text)).size !== 3,
    );
    expect(same).toEqual([]);
  });

  it('do not give the answer away by making it the longest choice', () => {
    const longest = ids.filter((id) => {
      const answer = strings[`${id}-a`].text.length;
      return answer > strings[`${id}-x`].text.length && answer > strings[`${id}-y`].text.length;
    });
    expect(longest.length / ids.length).toBeLessThanOrEqual(0.5);
  });
});

describe('generateLevel', () => {
  it.each(DIFFICULTIES)('asks every passage of difficulty %i, and no other', (difficulty) => {
    const asked = new Set(SEEDS.map((seed) => generateLevel(seed, difficulty, 'band-9-12').passage));
    expect([...asked].toSorted((a, b) => a.localeCompare(b))).toEqual(
      [...passagesFor(difficulty)].toSorted((a, b) => a.localeCompare(b)),
    );
  });

  it('puts the answer in every place across rounds', () => {
    const places = new Set(SEEDS.map((seed) => generateLevel(seed, 1, 'band-9-12').order.indexOf('a')));
    expect([...places].toSorted((a, b) => a - b)).toEqual([0, 1, 2]);
  });

  it('repeats a round for the same seed', () => {
    expect(generateLevel(5, 2, 'band-9-12')).toEqual(generateLevel(5, 2, 'band-9-12'));
  });

  it.each([0, MAX_READ_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-9-12')).toThrow(
      `Read and find out has difficulty 1 to 4, not ${String(difficulty)}.`,
    );
  });
});
