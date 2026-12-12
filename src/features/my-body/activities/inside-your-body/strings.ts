import { defineStrings, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import type { OrganId } from '../../parts.ts';

export const strings = defineStrings('inside-your-body', {
  title: { text: 'Inside your body' },
  goal: {
    text: 'Matches a simple job to the part inside the body that does it: heart, lungs, brain, stomach, bones, or muscles.',
    silent: 'parent',
  },
  ready: { text: 'Which part does this job?' },
  heart: { text: 'Which part pumps your blood?' },
  lungs: { text: 'Which parts help you breathe?' },
  brain: { text: 'Which part helps you think?' },
  stomach: { text: 'Which part mashes up your food?' },
  bones: { text: 'Which parts hold you up?' },
  muscles: { text: 'Which parts help you move?' },
  choices: { text: 'Parts inside your body', silent: 'decorative' },
});

export const prompts: Record<OrganId, SpokenHandle> = {
  heart: strings.heart,
  lungs: strings.lungs,
  brain: strings.brain,
  stomach: strings.stomach,
  bones: strings.bones,
  muscles: strings.muscles,
};
