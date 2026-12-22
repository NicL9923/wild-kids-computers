import { createRandom } from '../activityKit/random.ts';

/** A small stable number for a string, so each lesson shuffles its own way under one seed. */
function hash(text: string): number {
  let value = 0x811c9dc5;
  for (const character of text) value = Math.imul(value ^ (character.codePointAt(0) ?? 0), 0x01000193);
  return value >>> 0;
}

/** The order a check shows its choices in, as indexes into the authored list. */
export function choiceOrder(lessonId: string, seed: number, count: number): number[] {
  return createRandom((seed ^ hash(lessonId)) >>> 0).shuffle(Array.from({ length: count }, (_, index) => index));
}
