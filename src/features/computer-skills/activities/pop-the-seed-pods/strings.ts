import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('pop-the-seed-pods', {
  title: { text: 'Pop the seed pods' },
  goal: { text: 'Clicks a large target that stays still.', silent: 'parent' },
  instruction: { text: 'Click a seed pod to pop it.' },
  tapInstruction: { text: 'Tap a seed pod to pop it.' },
  clickHow: { text: 'Press the button with your pointer finger. That is a click.' },
  pod: { text: 'Seed pod' },
});
