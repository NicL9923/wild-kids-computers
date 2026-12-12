import { defineStrings, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import type { ExternalId } from '../../parts.ts';

export const strings = defineStrings('find-the-body-part', {
  title: { text: 'Find the part' },
  goal: { text: 'Finds a body part when its name is spoken.', silent: 'parent' },
  ready: { text: 'Find the part.' },
  head: { text: 'Find the head.' },
  hair: { text: 'Find the hair.' },
  eyes: { text: 'Find the eyes.' },
  ears: { text: 'Find the ears.' },
  nose: { text: 'Find the nose.' },
  mouth: { text: 'Find the mouth.' },
  arm: { text: 'Find the arm.' },
  hand: { text: 'Find the hand.' },
  tummy: { text: 'Find the tummy.' },
  leg: { text: 'Find the leg.' },
  foot: { text: 'Find the foot.' },
  choices: { text: 'Body parts', silent: 'decorative' },
});

/** The sentence for each part. The round speaks this, and the pictures stay unnamed in the sentence. */
export const prompts: Record<ExternalId, SpokenHandle> = {
  head: strings.head,
  hair: strings.hair,
  eyes: strings.eyes,
  ears: strings.ears,
  nose: strings.nose,
  mouth: strings.mouth,
  arm: strings.arm,
  hand: strings.hand,
  tummy: strings.tummy,
  leg: strings.leg,
  foot: strings.foot,
};
