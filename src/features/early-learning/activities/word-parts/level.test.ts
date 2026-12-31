import { describe, expect, it } from 'vitest';
import { generateLevel, MAX_DIFFICULTY, MAX_YOUNG_DIFFICULTY, type WordPartsLevel } from './level.ts';
import { affixHandle, clueHandle, wordHandle } from './strings.ts';
import { ALL_WORD_PART_ITEMS, COMPUTER_PREFIX_ITEMS, EARLY_ALL_ITEMS, ROOT_ITEMS, SPLIT_WORD_ITEMS } from './words.ts';

const SEEDS = Array.from({ length: 300 }, (_, index) => index * 1_901 + 29);

function problems(level: WordPartsLevel): string[] {
  const found: string[] = [];
  if (level.mode === 'split') {
    if (level.parts.join('') !== level.word) found.push(`${level.parts.join('')} does not spell ${level.word}`);
    const values = level.tiles.map((tile) => tile.value);
    for (const part of level.parts) {
      if (values.filter((v) => v === part).length !== 1) found.push(`missing or repeated part ${part}`);
    }
    const inOrder = values.filter((v) => level.parts.includes(v)).join('|');
    if (inOrder === level.parts.join('|')) found.push('split tiles already in order');
    return found;
  }
  const built = level.kind === 'prefix' ? `${level.affix}${level.base}` : `${level.base}${level.affix}`;
  if (built !== level.word) found.push(`${built} does not spell ${level.word}`);
  const affixes = level.tiles.map((tile) => tile.value);
  if (affixes.filter((affix) => affix === level.affix).length !== 1) found.push('answer is not offered once');
  if (new Set(affixes).size !== affixes.length) found.push('a tile repeats');
  if (new Set(level.tiles.map((tile) => tile.id)).size !== level.tiles.length) found.push('a tile id repeats');
  return found;
}

describe('word-parts word list', () => {
  it('joins base and affix/root cleanly with valid string handles across 6-8 and 9-12', () => {
    for (const item of [...ALL_WORD_PART_ITEMS, ...EARLY_ALL_ITEMS]) {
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
    for (const item of SPLIT_WORD_ITEMS) {
      expect(item.parts.join(''), item.word).toBe(item.word);
      expect(wordHandle(item.word).kind).toBe('spoken');
    }
    expect(ROOT_ITEMS.map((item) => item.affix)).toEqual(
      expect.arrayContaining(['tele', 'graph', 'port', 'bio', 'geo']),
    );
    for (const item of ROOT_ITEMS) {
      expect(clueHandle(item.word).text.toLowerCase(), item.word).not.toContain(item.affix.toLowerCase());
    }
  });

  it('starts with computer and app words and covers 6-8 un-, re-, -s, -ing, -ed, -ful, -less', () => {
    const words = COMPUTER_PREFIX_ITEMS.map((item) => item.word);
    for (const wanted of ['undo', 'redo', 'reopen', 'rename', 'resize', 'unlock', 'preview', 'upload', 'download']) {
      expect(words).toContain(wanted);
    }
    const earlyAffixes = new Set(EARLY_ALL_ITEMS.map((item) => item.affix));
    for (const wanted of ['un', 're', 's', 'ing', 'ed', 'ful', 'less']) {
      expect(earlyAffixes.has(wanted), wanted).toBe(true);
    }
  });
});

describe('generateLevel', () => {
  it.each([
    [1, 3],
    [2, 3],
    [3, 3],
    [4, 4],
  ])('at band-6-8 difficulty %i offers %i unique affix tiles', (difficulty, count) => {
    const positions = new Set<number>();
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-6-8');
      expect(level.mode).toBe('affix');
      expect(problems(level), `seed ${String(seed)}`).toEqual([]);
      expect(level.tiles).toHaveLength(count);
      if (level.mode === 'affix') positions.add(level.tiles.findIndex((tile) => tile.value === level.affix));
    }
    expect([...positions].toSorted((a, b) => a - b)).toEqual(Array.from({ length: count }, (_, i) => i));
  });

  it.each([
    [1, 'affix', 3],
    [2, 'affix', 4],
    [3, 'split', 4],
    [4, 'split', 5],
    [5, 'root', 3],
    [6, 'root', 4],
  ] as const)('at band-9-12 difficulty %i generates fair %s rounds with %i tiles', (difficulty, mode, count) => {
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-9-12');
      expect(level.mode).toBe(mode);
      expect(problems(level), `seed ${String(seed)}`).toEqual([]);
      expect(level.tiles).toHaveLength(count);
    }
  });

  it('repeats a round for the same seed', () => {
    expect(generateLevel(9, 2, 'band-6-8')).toEqual(generateLevel(9, 2, 'band-6-8'));
    expect(generateLevel(9, 3, 'band-9-12')).toEqual(generateLevel(9, 3, 'band-9-12'));
    expect(generateLevel(9, 5, 'band-9-12')).toEqual(generateLevel(9, 5, 'band-9-12'));
  });

  it.each([0, MAX_YOUNG_DIFFICULTY + 1, 1.5])('rejects band-6-8 difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-6-8')).toThrow(/difficulty 1 to 4, not/);
  });

  it.each([0, MAX_DIFFICULTY + 1, 1.5])('rejects band-9-12 difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-9-12')).toThrow(/difficulty 1 to 6, not/);
  });
});
