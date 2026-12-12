import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('build-a-body', {
  title: { text: 'Build a body' },
  goal: {
    text: 'Puts each body part where it belongs, by dragging or by clicking to pick it up and clicking to place it.',
    silent: 'parent',
  },
  instruction: { text: 'Put each part where it belongs.' },
});
