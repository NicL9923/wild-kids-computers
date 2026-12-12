import { defineStrings, type SpokenHandle } from '../../core/strings/defineStrings.ts';
import type { BodyPartId } from './parts.ts';

/** The spoken name of each body picture. Instructions compose with these, and buttons say them. */
export const strings = defineStrings('my-body-parts', {
  head: { text: 'head' },
  hair: { text: 'hair' },
  eyes: { text: 'eyes' },
  ears: { text: 'ears' },
  nose: { text: 'nose' },
  // The same phonemes as the shared mouth picture, so the clip is the one already shipped.
  mouth: { text: 'mouth', speech: '/mˈWθ/' },
  arm: { text: 'arm' },
  hand: { text: 'hand' },
  tummy: { text: 'tummy' },
  leg: { text: 'leg' },
  foot: { text: 'foot' },
  heart: { text: 'heart' },
  lungs: { text: 'lungs' },
  brain: { text: 'brain' },
  stomach: { text: 'stomach' },
  bones: { text: 'bones' },
  muscles: { text: 'muscles' },
});

export function partName(id: BodyPartId): SpokenHandle {
  return strings[id];
}
