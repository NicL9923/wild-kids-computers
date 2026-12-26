import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('put-the-cursor-there', {
  title: { text: 'Put the cursor there' },
  goal: { text: 'Clicks between letters or selects a word to choose where typing goes.', silent: 'parent' },
  instruction: { text: 'Click where the missing letter goes, then type it.' },
  instructionTouch: { text: 'Tap where the missing letter goes, then tap it.' },
  replaceInstruction: { text: 'Double-click the word that should change, then type the new word.' },
  replaceInstructionTouch: { text: 'Double-tap the word that should change, then type the new word.' },
  shouldSay: { text: 'Make it say:' },
  box: { text: 'Words to fix', silent: 'decorative' },
  hintGap: { text: 'Move the blinking line into the gap first.' },
  hintReplace: { text: 'Select the word to change, then type the new word.' },
  done: { text: 'That is right!' },
});
