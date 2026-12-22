import { box, mirrored, type Box } from '../../body/board.ts';

/**
 * Where each part of the body goes on the board, and where the loose parts wait. The child stands
 * in the middle; loose parts wait on both sides.
 */

export type Side = 'left' | 'right';

export type PartKind = 'head' | 'torso' | 'arm' | 'hand' | 'leg';

export type PlaceId = 'head' | 'torso' | `${'arm' | 'hand' | 'leg'}-${Side}`;

export interface Place {
  readonly id: PlaceId;
  readonly kind: PartKind;
  /** Which side of the screen. The head and body are in the middle and count as left. */
  readonly side: Side;
}

const place = (id: PlaceId, kind: PartKind, side: Side = 'left'): Place => ({ id, kind, side });

/** Every place, in the order the parts are drawn, back to front. */
export const PLACES: readonly Place[] = [
  place('leg-left', 'leg'),
  place('leg-right', 'leg', 'right'),
  place('arm-left', 'arm'),
  place('arm-right', 'arm', 'right'),
  place('hand-left', 'hand'),
  place('hand-right', 'hand', 'right'),
  place('torso', 'torso'),
  place('head', 'head'),
];

export function placeOf(id: PlaceId): Place {
  const found = PLACES.find((each) => each.id === id);
  if (found === undefined) throw new Error(`Build a body has no place ${id}.`);
  return found;
}

const sided = (side: Side, left: Box): Box => (side === 'left' ? left : mirrored(left));

/**
 * The box a part drawn on the left side of the body fills. `hand` says whether an arm has its
 * hand on it, which it does until the hands are parts of their own.
 */
export function artBox(kind: PartKind, side: Side, hand: boolean): Box {
  if (kind === 'head') return box(398, 0, 204, 182);
  if (kind === 'torso') return box(426, 160, 148, 150);
  if (kind === 'arm') return sided(side, hand ? box(322, 160, 158, 224) : box(344, 160, 136, 182));
  if (kind === 'hand') return sided(side, box(322, 298, 90, 90));
  return sided(side, box(412, 280, 80, 220));
}

/** The box a part can be dropped in. No two overlap. */
export function dropBox(id: PlaceId, hand: boolean): Box {
  const { kind, side } = placeOf(id);
  if (kind === 'head') return box(418, 2, 164, 168);
  if (kind === 'torso') return box(428, 172, 144, 134);
  if (kind === 'arm') return sided(side, box(316, 172, 100, hand ? 214 : 136));
  if (kind === 'hand') return sided(side, box(318, 310, 96, 90));
  return sided(side, box(418, 308, 80, 190));
}

export type Slot = 'big' | 'hand' | 'leg' | 'arm';

/**
 * Where a loose part waits on one side. `flipped` puts the legs and arms in the top row and the
 * head, body, and hands below them.
 */
export function slotBox(slot: Slot, side: Side, flipped: boolean): Box {
  const big = flipped ? 280 : 8;
  const long = flipped ? 8 : 244;
  const slots: Readonly<Record<Slot, Box>> = {
    big: box(2, big, 206, 190),
    hand: box(212, big + 44, 102, 102),
    leg: box(30, long, 96, 232),
    arm: box(140, long, 168, 232),
  };
  return sided(side, slots[slot]);
}
