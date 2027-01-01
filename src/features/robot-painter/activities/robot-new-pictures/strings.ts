import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('robot-new-pictures', {
  title: { text: 'New robot pictures' },
  goal: { text: 'Plans a program for a picture the child has not seen before.', silent: 'parent' },
  instruction: { text: 'Make a program to draw this new picture. Then press go.' },
  modeDraw: { text: 'Draw a picture' },
  modeSlip: { text: 'Find the slip' },
  slipInstruction: { text: 'One step in this robot plan goes a different way. Spot the slip, then fix it.' },
  slipPrompt: { text: 'Match the dashed target picture by spotting the step with a slip.' },
  slipFixedWhy: { text: 'Now the robot plan draws the exact target picture.' },
  stepPrefix: { text: 'Step' },
});
