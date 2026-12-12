import { defineStrings, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import type { SenseId } from '../../parts.ts';

export const strings = defineStrings('five-senses', {
  title: { text: 'Five senses' },
  goal: {
    text: 'Matches seeing, hearing, smelling, tasting, and touching to the body part that does it.',
    silent: 'parent',
  },
  ready: { text: 'Which part helps?' },
  see: { text: 'Which part helps you see?' },
  hear: { text: 'Which part helps you hear?' },
  smell: { text: 'Which part helps you smell?' },
  taste: { text: 'Which part helps you taste?' },
  touch: { text: 'Which part helps you touch?' },
  choices: { text: 'Body parts', silent: 'decorative' },
});

export const prompts: Record<SenseId, SpokenHandle> = {
  see: strings.see,
  hear: strings.hear,
  smell: strings.smell,
  taste: strings.taste,
  touch: strings.touch,
};
