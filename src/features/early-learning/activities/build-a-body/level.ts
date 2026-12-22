import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Box } from '../../body/board.ts';
import { CHILDREN } from '../../body/children.ts';
import { placeOf, slotBox, type PartKind, type PlaceId, type Side, type Slot } from './places.ts';

/**
 * Build a body: loose parts of a child wait on both sides, and the child puts each on the outline
 * where it goes. Difficulty hands over more of the body: first only the head and legs are loose,
 * then the arms, then the middle, and at the top the hands come off the arms.
 */

const LOOSE: readonly (readonly PlaceId[])[] = [
  ['head', 'leg-left', 'leg-right'],
  ['head', 'arm-left', 'arm-right', 'leg-left', 'leg-right'],
  ['head', 'torso', 'arm-left', 'arm-right', 'leg-left', 'leg-right'],
  ['head', 'torso', 'arm-left', 'arm-right', 'hand-left', 'hand-right', 'leg-left', 'leg-right'],
];

export const MAX_DIFFICULTY = LOOSE.length;

/** The parts that are on the outline from the start: everything that is not loose. */
const BODY: readonly PlaceId[] = ['head', 'torso', 'arm-left', 'arm-right', 'leg-left', 'leg-right'];

export interface Piece {
  /** A piece is named for the place it was taken from, though any place of its kind takes it. */
  readonly id: PlaceId;
  readonly kind: PartKind;
  /** The side it waits on, and so the side it is drawn for. */
  readonly side: Side;
  /** Where it waits. */
  readonly slot: Box;
}

export interface BuildABodyLevel {
  readonly pieces: readonly Piece[];
  /** The places already filled. */
  readonly given: readonly PlaceId[];
  /** True when the hands are pieces of their own, so the arms come without them. */
  readonly loose: { readonly hands: boolean };
  /** Which child is drawn, an index into the shared children. */
  readonly child: number;
}

/** Pure: the same seed and difficulty give the same round in every band. */
export function generateLevel(seed: number, difficulty: number, _band: Band): BuildABodyLevel {
  const loose = LOOSE[difficulty - 1];
  if (!Number.isInteger(difficulty) || loose === undefined) {
    throw new RangeError(`Build a body has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  const random = createRandom(seed);
  const headSide: Side = random.pick(['left', 'right']);
  const flipped = random.pick([false, true]);
  const slotOf = (id: PlaceId): [Slot, Side] => {
    const { kind, side } = placeOf(id);
    if (kind === 'head') return ['big', headSide];
    if (kind === 'torso') return ['big', headSide === 'left' ? 'right' : 'left'];
    return [kind, side];
  };
  const pieces = loose.map((id): Piece => {
    const [slot, side] = slotOf(id);
    return { id, kind: placeOf(id).kind, side, slot: slotBox(slot, side, flipped) };
  });
  return {
    pieces,
    given: BODY.filter((id) => !loose.includes(id)),
    loose: { hands: loose.includes('hand-left') },
    child: random.int(0, CHILDREN.length - 1),
  };
}
