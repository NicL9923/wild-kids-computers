import { describe, expect, it } from 'vitest';
import { SHAPE_KINDS } from '../../shapes/shapes.ts';
import { PICTURES } from './pictures.ts';
import { fitsPiece, generateLevel, MAX_DIFFICULTY, nextTurn, packTray, TRAY, type ShapeBuilderLevel } from './level.ts';

const SHAPE_PAINTS_SEEN = [
  'red',
  'orange',
  'yellow',
  'green',
  'blue',
  'purple',
  'pink',
  'brown',
  'gray',
  'white',
  'sky',
  'dark',
];

const SEEDS = Array.from({ length: 200 }, (_, index) => index * 3_571 + 2);

function problems(level: ShapeBuilderLevel): string[] {
  const found: string[] = [];
  const { picture, missing, tiles } = level;
  if (new Set(missing).size !== missing.length) found.push('a piece is missing twice');
  if (missing.some((index, place) => place > 0 && index < (missing[place - 1] ?? 0)))
    found.push('missing is not in order');
  if (tiles.some((tile, index) => tile.id !== `tile-${String(index)}`)) found.push('tile ids are not in order');
  for (const index of missing) {
    const piece = picture.pieces[index];
    if (piece === undefined) found.push(`no piece ${String(index)}`);
    else {
      const match = tiles.find((tile) => tile.piece === index);
      if (match === undefined) found.push(`no tile for piece ${String(index)}`);
      else if (!level.canTurn && !fitsPiece(match, piece)) found.push(`tile for ${String(index)} does not fit`);
      else if (level.canTurn && !fitsPiece({ ...match, turn: piece.turn ?? 0 }, piece)) {
        found.push(`tile for ${String(index)} cannot fit even after turning`);
      }
    }
  }
  for (const tile of tiles) {
    if (!(SHAPE_KINDS as readonly string[]).includes(tile.shape)) found.push(`${tile.id} is not a shape`);
    if (!(SHAPE_PAINTS_SEEN as readonly string[]).includes(tile.paint)) found.push(`${tile.id} has no paint`);
    if (tile.piece === null) {
      if ([...picture.pieces, ...picture.details].some((part) => part.shape === tile.shape)) {
        found.push(`spare ${tile.id} looks like a part of the picture`);
      }
    } else if (!missing.includes(tile.piece)) found.push(`${tile.id} belongs to a piece already drawn`);
    if (tile.left < 0 || tile.top < 0 || tile.left + tile.width > TRAY.width || tile.top + tile.height > TRAY.height) {
      found.push(`${tile.id} leaves the tray`);
    }
  }
  tiles.forEach((tile, index) => {
    for (const other of tiles.slice(index + 1)) {
      const apart =
        tile.left + tile.width <= other.left ||
        other.left + other.width <= tile.left ||
        tile.top + tile.height <= other.top ||
        other.top + other.height <= tile.top;
      if (!apart) found.push(`${tile.id} overlaps ${other.id}`);
    }
  });
  return found;
}

describe('generateLevel', () => {
  it.each([
    [1, 2, 0, false],
    [2, 3, 0, false],
    [3, 2, 1, false],
    [4, 3, 1, false],
    [5, 4, 1, false],
    [6, 3, 1, true],
    [7, 4, 2, true],
  ])('at difficulty %i takes away %i pieces, %i spares, canTurn=%s', (difficulty, missing, spares, canTurn) => {
    for (const seed of SEEDS) {
      const level = generateLevel(seed, difficulty, 'band-6-8');
      expect(problems(level), `seed ${String(seed)}`).toEqual([]);
      expect(level.missing).toHaveLength(missing);
      expect(level.tiles.filter((tile) => tile.piece === null)).toHaveLength(spares);
      expect(level.canTurn).toBe(canTurn);
      const turnedCount = level.tiles.filter((tile) => {
        if (tile.piece === null) return false;
        const piece = level.picture.pieces[tile.piece];
        return piece !== undefined && (tile.turn ?? 0) !== (piece.turn ?? 0);
      }).length;
      expect(turnedCount >= 1).toBe(canTurn);
    }
  });

  it('builds every picture across the easiest rounds', () => {
    const names = new Set(SEEDS.map((seed) => generateLevel(seed, 1, 'band-3-5').picture.name));
    expect([...names].toSorted()).toEqual(PICTURES.map((picture) => picture.name).toSorted());
  });

  it('cycles turns clockwise through all four orientations', () => {
    expect(nextTurn(0)).toBe(90);
    expect(nextTurn(90)).toBe(180);
    expect(nextTurn(180)).toBe(270);
    expect(nextTurn(270)).toBe(0);
  });

  it.each([0, MAX_DIFFICULTY + 1, 1.5])('rejects difficulty %s', (difficulty) => {
    expect(() => generateLevel(1, difficulty, 'band-3-5')).toThrow(
      `Shape builder has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`,
    );
  });
});

describe('packTray and fitsPiece', () => {
  it('centers boxes in the tray and rejects oversized boxes', () => {
    expect(
      packTray([
        { width: 100, height: 100 },
        { width: 200, height: 50 },
      ]),
    ).toEqual([
      { left: 65, top: 270 },
      { left: 195, top: 295 },
    ]);
    expect(packTray([{ width: TRAY.width + 1, height: 10 }])).toBeNull();
  });

  const piece = { shape: 'triangle', x: 0, y: 0, width: 100, height: 120, turn: 90, paint: 'red' } as const;
  it('matches exact shape, size, and turn', () => {
    expect(fitsPiece(piece, piece)).toBe(true);
    expect(fitsPiece({ ...piece, turn: 0 }, piece)).toBe(false);
  });
});
