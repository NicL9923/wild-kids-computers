import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { tierAt } from '../../offer.ts';
import { SKIN_TONES } from '../../parts.ts';

/**
 * Build a body: loose parts and the places they belong. A hand fits either hand place, and a
 * foot fits either foot place, so left and right are not the lesson. Easier rounds are the head
 * and the tummy. Then the hands. Then the feet.
 *
 * The board is 1000 by 700 units. Places and parts are center points, and a round's `size` is
 * the box around each one.
 */

export const BOARD = { width: 1000, height: 700 } as const;

export const PART_KINDS = ['head', 'tummy', 'hand', 'foot'] as const;

export type PartKind = (typeof PART_KINDS)[number];

interface BodySlot {
  readonly id: string;
  readonly kind: PartKind;
  readonly x: number;
  readonly y: number;
}

export interface BodyPiece {
  readonly id: string;
  readonly kind: PartKind;
  readonly x: number;
  readonly y: number;
}

export interface BuildLevel {
  readonly size: number;
  readonly tone: number;
  readonly slots: readonly BodySlot[];
  readonly pieces: readonly BodyPiece[];
}

interface Spot {
  readonly x: number;
  readonly y: number;
}

interface Layout {
  readonly size: number;
  readonly slots: readonly BodySlot[];
  readonly tray: readonly Spot[];
}

const LAYOUTS: readonly Layout[] = [
  {
    size: 200,
    slots: [
      { id: 'head', kind: 'head', x: 680, y: 210 },
      { id: 'tummy', kind: 'tummy', x: 680, y: 460 },
    ],
    tray: [
      { x: 220, y: 210 },
      { x: 220, y: 460 },
    ],
  },
  {
    size: 150,
    slots: [
      { id: 'head', kind: 'head', x: 700, y: 170 },
      { id: 'tummy', kind: 'tummy', x: 700, y: 370 },
      { id: 'hand-left', kind: 'hand', x: 490, y: 280 },
      { id: 'hand-right', kind: 'hand', x: 910, y: 280 },
    ],
    tray: [
      { x: 245, y: 590 },
      { x: 415, y: 590 },
      { x: 585, y: 590 },
      { x: 755, y: 590 },
    ],
  },
  {
    size: 120,
    slots: [
      { id: 'head', kind: 'head', x: 500, y: 130 },
      { id: 'tummy', kind: 'tummy', x: 500, y: 280 },
      { id: 'hand-left', kind: 'hand', x: 280, y: 270 },
      { id: 'hand-right', kind: 'hand', x: 720, y: 270 },
      { id: 'foot-left', kind: 'foot', x: 400, y: 450 },
      { id: 'foot-right', kind: 'foot', x: 600, y: 450 },
    ],
    tray: [
      { x: 160, y: 620 },
      { x: 296, y: 620 },
      { x: 432, y: 620 },
      { x: 568, y: 620 },
      { x: 704, y: 620 },
      { x: 840, y: 620 },
    ],
  },
];

export const MAX_DIFFICULTY = LAYOUTS.length;

/** The pause after the last part lands, so the child sees the body before the next round. */
export const BUILT_PAUSE_MS = 900;

/** A part fits a place of the same kind. Either hand fits either hand place, and the same for feet. */
export function pieceFits(pieceKind: PartKind, slotKind: PartKind): boolean {
  return pieceKind === slotKind;
}

/** An empty place this part can land in, or undefined when every matching place is full. */
export function openSlot(level: BuildLevel, pieceId: string, filled: ReadonlySet<string>): string | undefined {
  const piece = level.pieces.find((item) => item.id === pieceId);
  if (piece === undefined) return undefined;
  return level.slots.find((slot) => pieceFits(piece.kind, slot.kind) && !filled.has(slot.id))?.id;
}

export function generateLevel(seed: number, difficulty: number, _band: Band): BuildLevel {
  const layout = tierAt(LAYOUTS, difficulty, 'Build a body');
  const random = createRandom(seed);
  const spots = random.shuffle(layout.tray);
  const pieces = layout.slots.map((slot, index) => {
    const spot = spots[index];
    if (spot === undefined) throw new Error('Build a body has one tray spot for each part.');
    return { id: `${slot.kind}-${String(index)}`, kind: slot.kind, x: spot.x, y: spot.y };
  });
  return {
    size: layout.size,
    tone: random.int(0, SKIN_TONES - 1),
    slots: layout.slots,
    pieces,
  };
}
