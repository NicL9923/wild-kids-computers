import { box, mirrored, type Box } from '../../body/board.ts';

/**
 * The three pictures of a child: the whole child, the face up close, and the hands and feet up
 * close. Small parts get a close picture so that every place to touch stays large.
 */

export type PartId =
  | 'head'
  | 'hair'
  | 'eyes'
  | 'ears'
  | 'nose'
  | 'mouth'
  | 'neck'
  | 'shoulders'
  | 'arms'
  | 'elbows'
  | 'hands'
  | 'fingers'
  | 'belly'
  | 'legs'
  | 'knees'
  | 'feet'
  | 'toes';

export type ViewId = 'body' | 'face' | 'hands';

export interface Region {
  readonly part: PartId;
  readonly box: Box;
}

/** The part on both sides of the child. */
const pair = (part: PartId, left: Box): readonly Region[] => [
  { part, box: left },
  { part, box: mirrored(left) },
];

/** Where each part can be touched, top to bottom, which is the order Tab goes. No two overlap. */
export const REGIONS: Readonly<Record<ViewId, readonly Region[]>> = {
  body: [
    { part: 'head', box: box(420, 2, 160, 160) },
    ...pair('arms', box(350, 166, 78, 90)),
    { part: 'belly', box: box(428, 180, 144, 82) },
    ...pair('elbows', box(272, 196, 78, 88)),
    ...pair('hands', box(180, 150, 92, 94)),
    ...pair('legs', box(421, 263, 77, 80)),
    ...pair('knees', box(421, 344, 77, 78)),
    ...pair('feet', box(392, 423, 106, 76)),
  ],
  face: [
    { part: 'hair', box: box(386, 4, 228, 112) },
    ...pair('eyes', box(394, 138, 104, 82)),
    ...pair('ears', box(306, 178, 86, 92)),
    { part: 'nose', box: box(456, 222, 88, 78) },
    { part: 'mouth', box: box(426, 302, 148, 76) },
    { part: 'neck', box: box(440, 380, 120, 86) },
    ...pair('shoulders', box(262, 390, 176, 100)),
  ],
  hands: [
    { part: 'fingers', box: box(44, 34, 200, 182) },
    { part: 'fingers', box: box(256, 34, 200, 182) },
    { part: 'hands', box: box(44, 218, 200, 166) },
    { part: 'hands', box: box(256, 218, 200, 166) },
    { part: 'feet', box: box(546, 190, 196, 140) },
    { part: 'feet', box: box(758, 190, 196, 140) },
    { part: 'toes', box: box(546, 332, 196, 130) },
    { part: 'toes', box: box(758, 332, 196, 130) },
  ],
};

/** The parts that also answer for a touch on a part inside them: an elbow is on an arm. */
const WITHIN: Partial<Record<PartId, readonly PartId[]>> = {
  arms: ['elbows'],
  legs: ['knees'],
  hands: ['fingers'],
  feet: ['toes'],
};

export function answers(asked: PartId, touched: PartId): boolean {
  return asked === touched || (WITHIN[asked]?.includes(touched) ?? false);
}
