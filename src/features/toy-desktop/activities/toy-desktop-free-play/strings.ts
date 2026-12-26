import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('toy-desktop-free-play', {
  title: { text: 'Play on the toy computer' },
  goal: {
    text: 'Explores windows, menus, files, and small apps on a pretend computer, with no goal to reach.',
    silent: 'parent',
  },
  instruction: { text: 'This is a toy computer. Click a picture on its screen to open it.' },
  instructionTouch: { text: 'This is a toy computer. Tap a picture on its screen to open it.' },
});
