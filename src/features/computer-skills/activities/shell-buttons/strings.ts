import { defineStrings } from '../../../../core/strings/defineStrings.ts';

/**
 * Shared control names ("Hear it again", "Sound off", "Go back") come from
 * `src/core/strings/shared/controls.ts` so catalog rules stay clean.
 */
export const strings = defineStrings('shell-buttons', {
  title: { text: 'What do these buttons do?' },
  goal: { text: 'Recognizes the back, replay, sound, and next page buttons on every screen.', silent: 'parent' },
  instruction: { text: 'Press the one that says it again.' },
  promptReplayTouch: { text: 'Tap the one that says it again.' },
  promptSoundOff: { text: 'Turn the sound off.' },
  promptSoundOn: { text: 'Now turn the sound on.' },
  promptNext: { text: 'Go to the next page.' },
  promptExit: { text: 'Press the door to go out.' },
  promptExitTouch: { text: 'Tap the door to go out.' },
  nextPage: { text: 'Next page' },
  pretendGame: { text: 'Pretend game', silent: 'decorative' },
});
