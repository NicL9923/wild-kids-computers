import { describe, expect, it } from 'vitest';
import { SKIN_TONES } from '../../parts.ts';
import { BOARD, generateLevel, MAX_DIFFICULTY, openSlot, pieceFits, type BuildLevel } from './level.ts';

const COUNTS = [2, 4, 6] as const;
const KINDS = [
  ['head', 'tummy'],
  ['head', 'tummy', 'hand', 'hand'],
  ['head', 'tummy', 'hand', 'hand', 'foot', 'foot'],
] as const;

interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

function box(x: number, y: number, size: number): Box {
  return { left: x - size / 2, top: y - size / 2, right: x + size / 2, bottom: y + size / 2 };
}

/** Space between two boxes. Negative when they overlap. */
function separation(a: Box, b: Box): number {
  const dx = Math.max(a.left - b.right, b.left - a.right);
  const dy = Math.max(a.top - b.bottom, b.top - a.bottom);
  if (dx < 0 && dy < 0) return Math.max(dx, dy);
  if (dx < 0) return dy;
  if (dy < 0) return dx;
  return Math.hypot(dx, dy);
}

function boxes(level: BuildLevel): Box[] {
  return [...level.slots, ...level.pieces].map((item) => box(item.x, item.y, level.size));
}

describe('build a body', () => {
  it('adds the hands and then the feet, with the pinned counts', () => {
    expect(MAX_DIFFICULTY).toBe(COUNTS.length);
    for (const [index, count] of COUNTS.entries()) {
      const level = generateLevel(1, index + 1, 'band-3-5');
      expect(level.pieces).toHaveLength(count);
      expect(level.slots).toHaveLength(count);
      const kinds = KINDS[index];
      if (kinds === undefined) throw new Error('missing kind list');
      expect(level.pieces.map((piece) => piece.kind).toSorted()).toEqual([...kinds].toSorted());
      expect(level.slots.map((slot) => slot.kind).toSorted()).toEqual([...kinds].toSorted());
    }
  });

  it('keeps every part on the board and clear of the others, for many tray orders', () => {
    for (const difficulty of [1, 2, 3]) {
      for (let seed = 0; seed < 30; seed += 1) {
        const level = generateLevel(seed, difficulty, 'band-6-8');
        const items = boxes(level);
        for (const item of items) {
          expect(item.left).toBeGreaterThanOrEqual(8);
          expect(item.top).toBeGreaterThanOrEqual(8);
          expect(item.right).toBeLessThanOrEqual(BOARD.width - 8);
          expect(item.bottom).toBeLessThanOrEqual(BOARD.height - 8);
        }
        for (let i = 0; i < items.length; i += 1) {
          for (let j = i + 1; j < items.length; j += 1) {
            const first = items[i];
            const second = items[j];
            if (first === undefined || second === undefined) throw new Error('missing box');
            expect(separation(first, second)).toBeGreaterThanOrEqual(12);
          }
        }
        expect(new Set(level.pieces.map((piece) => piece.id)).size).toBe(level.pieces.length);
        expect(new Set(level.slots.map((slot) => slot.id)).size).toBe(level.slots.length);
        expect(level.tone).toBeGreaterThanOrEqual(0);
        expect(level.tone).toBeLessThan(SKIN_TONES);
      }
    }
  });

  it('moves the loose parts around, so the tray is not the same row every time', () => {
    const rows = new Set<string>();
    for (let seed = 0; seed < 20; seed += 1) {
      const level = generateLevel(seed, 2, 'band-3-5');
      rows.add(level.pieces.map((piece) => `${piece.id}:${String(piece.x)}`).join(','));
    }
    expect(rows.size).toBeGreaterThan(1);
  });

  it('lets a hand take either hand place, and no other kind of place', () => {
    expect(pieceFits('hand', 'hand')).toBe(true);
    expect(pieceFits('foot', 'foot')).toBe(true);
    expect(pieceFits('head', 'tummy')).toBe(false);
    expect(pieceFits('hand', 'foot')).toBe(false);
    const level = generateLevel(4, 3, 'band-9-12');
    const hand = level.pieces.find((piece) => piece.kind === 'hand');
    if (hand === undefined) throw new Error('the full body has a hand');
    const handSlots = level.slots.filter((slot) => slot.kind === 'hand').map((slot) => slot.id);
    expect(openSlot(level, hand.id, new Set())).toBe(handSlots[0]);
    expect(openSlot(level, hand.id, new Set(handSlots.slice(0, 1)))).toBe(handSlots[1]);
    expect(openSlot(level, hand.id, new Set(handSlots))).toBeUndefined();
    expect(openSlot(level, 'missing', new Set())).toBeUndefined();
  });

  it('does not change with the band, and rejects a difficulty it does not have', () => {
    expect(generateLevel(7, 2, 'band-3-5')).toEqual(generateLevel(7, 2, 'band-9-12'));
    expect(() => generateLevel(1, 0, 'band-3-5')).toThrow(/difficulty 1 to 3, not 0/);
    expect(() => generateLevel(1, 4, 'band-3-5')).toThrow(/not 4/);
  });
});
