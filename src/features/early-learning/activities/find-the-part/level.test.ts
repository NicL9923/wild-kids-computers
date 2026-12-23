import { describe, expect, it } from 'vitest';
import { BOARD, MIN_BOX, overlaps } from '../../body/board.ts';
import { CHILDREN } from '../../body/children.ts';
import { ASKS, generateLevel, MAX_DIFFICULTY, type FindThePartLevel } from './level.ts';
import { answers, REGIONS, type PartId, type ViewId } from './views.ts';

const SEEDS = Array.from({ length: 400 }, (_, seed) => seed);
const DIFFICULTIES = [1, 2, 3, 4, 5];
const roundsAt = (difficulty: number): FindThePartLevel[] =>
  SEEDS.map((seed) => generateLevel(seed, difficulty, 'band-3-5'));

/** What can be asked at each difficulty, the design: obvious parts first. */
const ASKABLE: readonly (readonly PartId[])[] = [
  ['head', 'belly', 'hands', 'feet'],
  ['head', 'belly', 'hands', 'feet', 'arms', 'legs', 'eyes', 'nose', 'mouth'],
  ['head', 'belly', 'hands', 'feet', 'arms', 'legs', 'knees', 'eyes', 'nose', 'mouth', 'ears', 'hair'],
  [
    'head',
    'belly',
    'hands',
    'feet',
    'arms',
    'legs',
    'knees',
    'elbows',
    'eyes',
    'nose',
    'mouth',
    'ears',
    'hair',
    'neck',
    'shoulders',
  ],
  [
    'head',
    'belly',
    'hands',
    'feet',
    'arms',
    'legs',
    'knees',
    'elbows',
    'eyes',
    'nose',
    'mouth',
    'ears',
    'hair',
    'neck',
    'shoulders',
    'fingers',
    'toes',
  ],
];

const sorted = (parts: Iterable<PartId>) => [...new Set(parts)].toSorted();

describe('find the part levels', () => {
  it('has five difficulties', () => {
    expect(MAX_DIFFICULTY).toBe(DIFFICULTIES.length);
  });

  it.each(DIFFICULTIES)('asks for every part of difficulty %i and no harder one', (difficulty) => {
    const asked = roundsAt(difficulty).flatMap((level) => level.targets);
    expect(sorted(asked)).toEqual(sorted(ASKABLE[difficulty - 1] ?? []));
  });

  it.each(DIFFICULTIES)('asks three different parts that are on the picture at difficulty %i', (difficulty) => {
    for (const { view, targets } of roundsAt(difficulty)) {
      expect(new Set(targets).size).toBe(ASKS);
      for (const target of targets) {
        expect(REGIONS[view].some((region) => region.part === target)).toBe(true);
      }
    }
  });

  it('brings in the new parts of a level in every round on their picture', () => {
    for (const { view, targets } of roundsAt(3)) {
      const joining: Partial<Record<ViewId, readonly PartId[]>> = { body: ['knees'], face: ['ears', 'hair'] };
      expect(targets.some((target) => joining[view]?.includes(target))).toBe(true);
    }
  });

  it('starts with the whole child and reaches all three pictures', () => {
    expect(new Set(roundsAt(1).map((level) => level.view))).toEqual(new Set(['body']));
    expect(new Set(roundsAt(5).map((level) => level.view))).toEqual(new Set(['body', 'face', 'hands']));
  });

  it('draws every child sometimes', () => {
    expect(new Set(roundsAt(1).map((level) => level.child)).size).toBe(CHILDREN.length);
  });

  it('rejects a difficulty outside the range', () => {
    for (const difficulty of [0, MAX_DIFFICULTY + 1, 1.5]) {
      expect(() => generateLevel(1, difficulty, 'band-3-5')).toThrow(RangeError);
    }
  });
});

describe('the places to touch', () => {
  const views = Object.entries(REGIONS);

  it.each(views)('are large and on the board on the %s picture', (_view, regions) => {
    for (const { box } of regions) {
      expect(box.width).toBeGreaterThanOrEqual(MIN_BOX);
      expect(box.height).toBeGreaterThanOrEqual(MIN_BOX);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(BOARD.width);
      expect(box.y + box.height).toBeLessThanOrEqual(BOARD.height);
    }
  });

  it.each(views)('never overlap on the %s picture, so a touch means one part', (_view, regions) => {
    const clashes = regions.flatMap((a, i) =>
      regions.slice(i + 1).flatMap((b) => (overlaps(a.box, b.box) ? [`${a.part} and ${b.part}`] : [])),
    );
    expect(clashes).toEqual([]);
  });

  it('lets a part inside another answer for it, but never the other way', () => {
    expect(answers('arms', 'elbows')).toBe(true);
    expect(answers('legs', 'knees')).toBe(true);
    expect(answers('hands', 'fingers')).toBe(true);
    expect(answers('feet', 'toes')).toBe(true);
    expect(answers('elbows', 'arms')).toBe(false);
    expect(answers('toes', 'feet')).toBe(false);
    expect(answers('nose', 'mouth')).toBe(false);
  });
});
