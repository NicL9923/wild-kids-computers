import { defineStrings } from '../../../core/strings/defineStrings.ts';

/** The names of the on-screen keys, for the key caps and for screen readers. */
export const screenKeyStrings = defineStrings('screen-keys', {
  shift: { text: 'Shift', silent: 'decorative' },
  control: { text: 'Ctrl', silent: 'decorative' },
  command: { text: '⌘ Command', silent: 'decorative' },
  space: { text: 'Space', silent: 'decorative' },
  enter: { text: 'Enter', silent: 'decorative' },
  return: { text: 'Return', silent: 'decorative' },
  backspace: { text: 'Backspace', silent: 'decorative' },
  delete: { text: 'delete', silent: 'decorative' },
  forwardDelete: { text: 'Delete', silent: 'decorative' },
  forwardDeleteMac: { text: 'fn delete', silent: 'decorative' },
  up: { text: 'up arrow', silent: 'decorative' },
  down: { text: 'down arrow', silent: 'decorative' },
  left: { text: 'left arrow', silent: 'decorative' },
  right: { text: 'right arrow', silent: 'decorative' },
});
