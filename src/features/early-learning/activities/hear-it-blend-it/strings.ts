import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('hear-it-blend-it', {
  title: { text: 'Hear it, blend it' },
  goal: { text: 'Blends spoken sounds, taps syllables, and swaps one sound in a word.', silent: 'parent' },
  instruction: { text: 'Listen to the sounds. Which picture is the word?' },
  syllableInstruction: { text: 'Listen to the word. Tap once for each beat, then press check.' },
  swapInstruction: { text: 'Change one sound to make a new word. Pick its picture.' },
  swapStart: { text: 'Start with' },
  swapChange: { text: 'Now change' },
  swapTo: { text: 'to' },
  hearAgain: { text: 'Hear the sounds again', silent: 'decorative' },
  hearWordAgain: { text: 'Hear the word again', silent: 'decorative' },
  tapBeat: { text: 'Tap a beat' },
  clearBeats: { text: 'Start beats over' },
  checkBeats: { text: 'Check' },
  tapCountOff: { text: 'Listen closely and count each beat.' },
  tapOnceFirst: { text: 'Tap once for each beat in the word.' },
  pictures: { text: 'Pictures to choose from', silent: 'decorative' },
  beats: { text: 'Word beats', silent: 'decorative' },
});
