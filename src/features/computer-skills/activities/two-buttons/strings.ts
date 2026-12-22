import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('two-buttons', {
  title: { text: 'Two buttons' },
  goal: { text: 'Clicks with the right mouse button, and tells it from a left click.', silent: 'parent' },
  instruction: { text: 'Each thing shows a mouse. Click it with the button that is lit.' },
  trackpad: { text: 'On a trackpad, click or tap with two fingers to right-click.' },
  tapInstruction: { text: 'Each thing shows a finger. Tap it, or touch and hold it.' },
  holdTip: { text: 'Touch and hold works like a right-click.' },
  tapOnce: { text: 'Tap it quickly.' },
  holdDown: { text: 'Touch it and hold your finger down.' },
  useLeft: { text: 'Click the left button.' },
  useRight: { text: 'Click the right button. On a trackpad, click or tap with two fingers.' },
  left: { text: 'Left', silent: 'decorative' },
  right: { text: 'Right', silent: 'decorative' },
  tap: { text: 'Tap', silent: 'decorative' },
  hold: { text: 'Hold', silent: 'decorative' },
});
