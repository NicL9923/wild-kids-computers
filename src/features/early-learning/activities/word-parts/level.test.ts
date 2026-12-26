import { describe, expect, it } from 'vitest';
import { generateLevel, MAX_DIFFICULTY, type WordPartsLevel } from './level.ts';
import { affixHandle, clueHandle, wordHandle } from './strings.ts';
import { ALL_ITEMS, COMPUTER_PREFIX_ITEMS } from './words.ts';

const SEEDS = Array.from({ length: 300 }, (_, index) => index * 1_901 + 29);

function problems(level: WordPartsLevel): string[] {
  const found: string[] = [];
  const built = level.kind === 'prefix' ? `${level.affix}${level.base}` : `${level.base}${level.affix}`;
  if (built !== level.word) found.push(`${built} does not spell ${level.word}`);
  const affixes = level.tiles.map((tile) => tile.affix);
  if (affixes.filter((affix) => affix === level.affix).length !== 1) found.push('answer is not offered once');
  if (new Set(affixes).size !== affixes.length) found.push('a tile repeats');
  if (new Set(level.tiles.map((tile) => tile.id)).size !== level.tiles.length) found.push('a tile id repeats');
  return found;
}

describe('word-parts word list', () => {
  it('joins base and affix cleanly with unique words and valid string handles', () => {
    expect(new Set(ALL_ITEMS.map((item) => item.word)).size).toBe(ALL_ITEMS.length);
    for (const item of ALL_ITEMS) {
      const built = item.kind === 'prefix' ? `${item.affix}${item.base}` : `${item.base}${item.affix}`;
      expect(built, item.word).toBe(item.word);
      expect(item.distractors).not.toContain(item.affix);
      expect(new Set(item.distractors).size).toBe(item.distractors.length);
      expect(item.distractors.length).toBeGreaterThanOrEqual(3);
      expect(clueHandle(item.word).kind).toBe('spoken');
      expect(wordHandle(item.word).kind).toBe('spoken');
      expect(affixHandle(item.affix).kind).toBe('spoken');
      for (const distractor of item.distractors) expect(affixHandle(distractor).kind).toBe('spoken');
    }
  });

  it('starts with computer and app words from the report', () => {
    const words = COMPUTER_PREFIX_ITEMS.map((item) => item.word);
    for (const wanted of ['undo', 'redo', 'reopen', 'rename', 'resize', 'unlock', 'preview', 'upload', 'download']) {
      expect(words).toContain(wanted);
    }
  });
});

describe('generateLevel', () => {
  it.each([
    [1, 3],
    [2, 3],
    [3, 3],
    [4, 4],
  ])('at difficulty %i offers %i unique tiles with the answer in every slot', (difficulty, count) => {
    const positions = new Set<number>();
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-9-12');
      expect(problems(level), `seed ${String(seed)}`).toEqual([]);
      expect(level.tiles).toHaveLength(count);
      positions.add(level.tiles.findIndex((tile) => tile.affix === level.affix));
    }
    expect([...positions].toSorted((a, b) => a - b)).toEqual(Array.from({ length: count }, (_, i) => i));
  });

  it('repeats a round for the same seed', () => {
    expect(generateLevel(9, 2, 'band-9-12')).toEqual(generateLevel(9, 2, 'band-9-12'));
  });

  it.each([0, MAX_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-9-12')).toThrow(/difficulty 1 to 4, not/);
  });
});
