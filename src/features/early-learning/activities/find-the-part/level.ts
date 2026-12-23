import type { Band } from '../../../../core/bands.ts';
import { createRandom } from '../../../../core/activityKit/random.ts';
import { CHILDREN } from '../../body/children.ts';
import type { PartId, ViewId } from './views.ts';

/**
 * Find the part: the voice names a body part and the child touches it on a picture of a child.
 * A round is three asks on one picture. Difficulty starts with the parts a young child hears
 * most, such as head and hands, and adds less obvious ones, such as elbows and fingers.
 */

export const ASKS = 3;

/** The parts that join at each difficulty, 1 first, by the picture that shows them. */
const JOINING: readonly Partial<Record<ViewId, readonly PartId[]>>[] = [
  { body: ['head', 'belly', 'hands', 'feet'] },
  { body: ['arms', 'legs'], face: ['eyes', 'nose', 'mouth'] },
  { body: ['knees'], face: ['ears', 'hair'] },
  { body: ['elbows'], face: ['neck', 'shoulders'] },
  { hands: ['hands', 'fingers', 'feet', 'toes'] },
];

export const MAX_DIFFICULTY = JOINING.length;

export interface FindThePartLevel {
  readonly view: ViewId;
  /** The parts to ask for, in order. All different, all on this picture. */
  readonly targets: readonly PartId[];
  /** Which child is drawn, an index into the shared children. */
  readonly child: number;
}

/** The parts each picture can ask for at one difficulty, only for pictures with a full round. */
function poolsAt(difficulty: number): [ViewId, PartId[]][] {
  if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > MAX_DIFFICULTY) {
    throw new RangeError(`Find the part has difficulty 1 to ${String(MAX_DIFFICULTY)}, not ${String(difficulty)}.`);
  }
  const reached = JOINING.slice(0, difficulty);
  return (['body', 'face', 'hands'] as const)
    .map((view): [ViewId, PartId[]] => [view, reached.flatMap((tier) => tier[view] ?? [])])
    .filter(([, pool]) => pool.length >= ASKS);
}

/** Pure: the same seed and difficulty give the same round in every band. */
export function generateLevel(seed: number, difficulty: number, _band: Band): FindThePartLevel {
  const random = createRandom(seed);
  const [view, pool] = random.pick(poolsAt(difficulty));
  // A picture with parts that are new at this level asks for at least one of them.
  const joining = JOINING[difficulty - 1]?.[view] ?? [];
  const first = joining.length > 0 ? [random.pick(joining)] : [];
  const rest = random.sample(
    pool.filter((part) => !first.includes(part)),
    ASKS - first.length,
  );
  return { view, targets: random.shuffle([...first, ...rest]), child: random.int(0, CHILDREN.length - 1) };
}
