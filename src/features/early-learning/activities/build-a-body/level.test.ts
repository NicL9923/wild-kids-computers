import { describe, expect, it } from 'vitest';
import { BOARD, MIN_BOX, overlaps, type Box } from '../../body/board.ts';
import { CHILDREN } from '../../body/children.ts';
import { generateLevel, MAX_DIFFICULTY, type BuildABodyLevel } from './level.ts';
import { artBox, dropBox, placeOf, PLACES, type PlaceId } from './places.ts';

const SEEDS = Array.from({ length: 200 }, (_, seed) => seed);
const DIFFICULTIES = [1, 2, 3, 4];
const roundsAt = (difficulty: number): BuildABodyLevel[] =>
  SEEDS.map((seed) => generateLevel(seed, difficulty, 'band-3-5'));

/** The loose parts at each difficulty, the design. */
const LOOSE: readonly (readonly PlaceId[])[] = [
  ['head', 'leg-left', 'leg-right'],
  ['head', 'arm-left', 'arm-right', 'leg-left', 'leg-right'],
  ['head', 'torso', 'arm-left', 'arm-right', 'leg-left', 'leg-right'],
  ['head', 'torso', 'arm-left', 'arm-right', 'hand-left', 'hand-right', 'leg-left', 'leg-right'],
];

const onBoard = ({ x, y, width, height }: Box) =>
  x >= 0 && y >= 0 && x + width <= BOARD.width && y + height <= BOARD.height;

const clashes = (boxes: readonly (readonly [string, Box])[]) =>
  boxes.flatMap(([a, first], i) =>
    boxes.slice(i + 1).flatMap(([b, second]) => (overlaps(first, second) ? [`${a} and ${b}`] : [])),
  );

describe('build a body levels', () => {
  it('has four difficulties', () => {
    expect(MAX_DIFFICULTY).toBe(DIFFICULTIES.length);
  });

  it.each(DIFFICULTIES)('leaves the right parts loose at difficulty %i and fills the rest in', (difficulty) => {
    for (const level of roundsAt(difficulty)) {
      const loose = level.pieces.map((piece) => piece.id);
      expect(loose).toEqual(LOOSE[difficulty - 1]);
      for (const id of level.given) expect(loose).not.toContain(id);
      const filled = [...loose, ...level.given].filter((id) => !id.startsWith('hand'));
      expect(filled.toSorted()).toEqual(['arm-left', 'arm-right', 'head', 'leg-left', 'leg-right', 'torso']);
      expect(level.loose.hands).toBe(difficulty === 4);
    }
  });

  it.each(DIFFICULTIES)('waits each part in its own large slot clear of the body at %i', (difficulty) => {
    for (const level of roundsAt(difficulty)) {
      const hand = !level.loose.hands;
      const places = PLACES.filter(({ kind }) => kind !== 'hand' || level.loose.hands).map(
        ({ id }) => [id, dropBox(id, hand)] as const,
      );
      const slots = level.pieces.map((piece) => [`${piece.id} waiting`, piece.slot] as const);
      expect(clashes([...places, ...slots])).toEqual([]);
      for (const piece of level.pieces) {
        expect(onBoard(piece.slot)).toBe(true);
        const art = artBox(piece.kind, piece.side, hand);
        expect(art.width).toBeLessThanOrEqual(piece.slot.width);
        expect(art.height).toBeLessThanOrEqual(piece.slot.height);
        expect(Math.min(piece.slot.width, piece.slot.height)).toBeGreaterThanOrEqual(MIN_BOX);
      }
      for (const [, box] of places) {
        expect(onBoard(box)).toBe(true);
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(MIN_BOX);
      }
    }
  });

  it('draws a side part for the side it waits on, and moves the head between sides and rows', () => {
    const heads = new Set<string>();
    for (const level of roundsAt(4)) {
      const limbs = level.pieces.filter((piece) => piece.kind !== 'head' && piece.kind !== 'torso');
      expect(limbs.map((piece) => piece.side)).toEqual(limbs.map((piece) => placeOf(piece.id).side));
      for (const piece of level.pieces) {
        const onLeft = piece.slot.x + piece.slot.width <= BOARD.width / 2;
        expect(onLeft).toBe(piece.side === 'left');
        if (piece.id === 'head') heads.add(`${piece.side} ${piece.slot.y}`);
      }
    }
    expect(heads.size).toBe(4);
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
