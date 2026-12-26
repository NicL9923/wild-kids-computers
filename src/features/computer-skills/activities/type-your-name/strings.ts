import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('type-your-name', {
  title: { text: 'Type your name' },
  goal: { text: 'Types their own name on the keyboard and sees it on a sign, flag, or boat.', silent: 'parent' },
  instruction: { text: 'Type your name.' },
  sampleInstruction: { text: 'Type the name on the card.' },
  holdShift: { text: 'Hold Shift for a capital letter.' },
  tapShift: { text: 'Tap Shift, then the letter, for a capital.' },
  spaceKey: { text: 'space bar' },
  dashKey: { text: 'dash' },
  apostropheKey: { text: 'apostrophe' },
  nameCard: { text: 'Name card', silent: 'decorative' },
  doorSign: { text: 'Door sign', silent: 'decorative' },
  flag: { text: 'Flag', silent: 'decorative' },
  boat: { text: 'Boat', silent: 'decorative' },
});
