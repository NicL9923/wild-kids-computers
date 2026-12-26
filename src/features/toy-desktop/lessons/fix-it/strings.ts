import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('fix-it', {
  title: { text: 'Fix it' },
  goal: {
    text: 'Solves simple computer problems: sound turned off, a window minimized, hidden behind another, pushed off the screen, a stuck app, or a low battery.',
    silent: 'parent',
  },
  instruction: { text: 'Something is not right on this computer. Fix it.' },
  soundOff: { text: 'The sound is off. Turn it back on.' },
  soundProblem: { text: 'You hear nothing. The speaker icon has a line through it.' },
  minimized: { text: 'A window is hiding in the strip at the bottom. Bring it back.' },
  minimizedNoteProblem: { text: 'You were writing a note. Where did it go?' },
  minimizedProblem: { text: 'You had a window open. Where did it go?' },
  behind: { text: 'A window is hiding behind another one. Bring it to the front.' },
  behindProblem: { text: 'One of your windows is hiding. Can you find it?' },
  offSide: { text: 'A window slid off the edge of the screen. Move it back.' },
  offSideProblem: { text: 'Part of this window is missing.' },
  frozen: { text: 'Close the app that stopped answering, then open it again.' },
  frozenProblem: { text: 'This app stopped answering.' },
  battery: { text: 'Plug in the charger to give the computer power.' },
  batteryProblem: { text: 'The battery is almost empty.' },
});
