import { describe, expect, it } from 'vitest';
import { expectNoPositionTell } from '../../../../core/activityKit/testing/positionTell.ts';
import { SHAPE_KINDS } from '../../shapes/shapes.ts';
import { binForShape, FORMS, generateLevel, lookAlike, MAX_DIFFICULTY, type HolesLevel } from './level.ts';

const SEEDS = Array.from({ length: 200 }, (_, index) => index * 6_151 + 5);

const BRIGHT: readonly string[] = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink'];
const BASIC = ['circle', 'square', 'triangle'];
const COMMON = [...BASIC, 'heart', 'rectangle', 'star'];

function holeProblems(level: HolesLevel): string[] {
  const found: string[] = [];
  const shapes = level.pieces.map((piece) => piece.shape);
  if (new Set(shapes).size !== shapes.length) found.push('a shape repeats');
  if (
    level.holes
      .map((h) => h.shape)
      .toSorted()
      .join() !== [...shapes].toSorted().join()
  ) {
    found.push('the holes do not match the shapes');
  }
  if (level.pieces.some((piece, index) => piece.id !== `piece-${String(index)}`)) {
    found.push('piece ids are not in order');
  }
  if (level.pieces.some((piece) => !BRIGHT.includes(piece.paint))) found.push('a piece has no bright paint');
  if (new Set(level.pieces.map((piece) => piece.paint)).size !== level.pieces.length) {
    found.push('two pieces share a paint');
  }
  return found;
}

function mostAlike(level: HolesLevel): number {
  const shapes = level.pieces.map((piece) => piece.shape);
  return Math.max(...shapes.map((shape) => shapes.filter((other) => lookAlike(shape, other)).length));
}

describe('generateLevel', () => {
  it.each([
    [1, 2, BASIC, 0],
    [2, 3, BASIC, 0],
    [3, 3, COMMON, 0],
    [4, 4, COMMON, 0],
    [6, 5, SHAPE_KINDS, 1],
  ] as const)('at holes difficulty %i gives %i fair shapes', (difficulty, count, pool, alike) => {
    const turnsSeen = new Set<number>();
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-6-8');
      expect(level.mode).toBe('holes');
      if (level.mode !== 'holes') continue;
      expect(holeProblems(level), `seed ${String(seed)}`).toEqual([]);
      expect(level.pieces).toHaveLength(count);
      for (const piece of level.pieces) {
        expect(pool as readonly string[]).toContain(piece.shape);
        turnsSeen.add(piece.turn);
      }
      expect(alike === 0 ? mostAlike(level) === 0 : mostAlike(level) >= alike, `seed ${String(seed)}`).toBe(true);
    }
    expect(turnsSeen.size > 1).toBe(difficulty >= 2);
  });

  it.each([5, 7] as const)('at find-all difficulty %i includes varied matches and near misses', (difficulty) => {
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-6-8');
      expect(level.mode).toBe('find-all');
      if (level.mode !== 'find-all') continue;
      const matches = level.cards.filter((c) => c.isMatch);
      const nearMisses = level.cards.filter((c) => c.isNearMiss);
      expect(matches.length).toBeGreaterThanOrEqual(2);
      expect(nearMisses.length).toBeGreaterThanOrEqual(1);
      expect(matches.every((c) => !c.isNearMiss && c.kind === level.targetShape)).toBe(true);
      expect(nearMisses.every((c) => !c.isMatch)).toBe(true);
    }
  });

  it.each([8, 9, 10] as const)('at sort-sides difficulty %i puts at least one shape in each bin', (difficulty) => {
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-6-8');
      expect(level.mode).toBe('sort-sides');
      if (level.mode !== 'sort-sides') continue;
      for (const bin of level.bins) {
        expect(level.pieces.some((p) => p.bin === bin)).toBe(true);
      }
      for (const piece of level.pieces) {
        expect(binForShape(piece.shape)).toBe(piece.bin);
      }
    }
  });

  it('gives no hole away by position at difficulty 1', () => {
    const seeds = Array.from({ length: 400 }, (_, index) => index * 6_151 + 5);
    expectNoPositionTell(seeds, (seed) => {
      const level = generateLevel(seed, 1, 'band-6-8');
      if (level.mode !== 'holes') throw new Error('expected holes');
      return { positions: level.pieces.map((piece) => level.holes.findIndex((h) => h.shape === piece.shape)) };
    });
  });

  it('repeats a round for the same seed and rejects out-of-range difficulties', () => {
    expect(generateLevel(3, 5, 'band-3-5')).toEqual(generateLevel(3, 5, 'band-3-5'));
    expect(() => generateLevel(1, 0, 'band-3-5')).toThrow(/difficulty 1 to 10/);
    expect(() => generateLevel(1, MAX_DIFFICULTY + 1, 'band-3-5')).toThrow(/difficulty 1 to 10/);
  });
});

describe('lookAlike and FORMS', () => {
  it('identifies look-alike pairs', () => {
    expect(lookAlike('circle', 'oval')).toBe(true);
    expect(lookAlike('square', 'rectangle')).toBe(true);
    expect(lookAlike('circle', 'square')).toBe(false);
  });

  it('keeps every side of every default form at least 75 units', () => {
    for (const shape of SHAPE_KINDS) {
      expect(Math.min(FORMS[shape].width, FORMS[shape].height)).toBeGreaterThanOrEqual(75);
    }
  });
});
