import { defineStrings } from '../../../core/strings/defineStrings.ts';

/**
 * One short spoken line per computer-skills activity about what the child just did. The finish
 * screen says it after "All done." A registry test fails when an activity has none.
 */
export const strings = defineStrings('finish-computer-skills', {
  'shell-buttons': { text: 'You tried the buttons on the screen.' },
  'wake-the-meadow': { text: 'You moved the pointer across the meadow.' },
  'catch-the-fireflies': { text: 'You caught the fireflies.' },
  'press-and-hold': { text: 'You pressed and held to bloom flowers.' },
  'pop-the-seed-pods': { text: 'You popped the seed pods.' },
  'knock-knock': { text: 'You double-clicked the doors.' },
  'pack-the-picnic': { text: 'You packed the picnic basket.' },
  'follow-the-trail': { text: 'You followed the trail.' },
  'two-buttons': { text: 'You used left-click and right-click.' },
  'climb-the-tall-tree': { text: 'You scrolled up and down the tree.' },
  'trackpad-moves': { text: 'You practiced moving on the trackpad.' },
  'zoom-explorer': { text: 'You zoomed in and out to look closer.' },
  'sliders-and-dials': { text: 'You moved the sliders and dials.' },
  'any-key-party': { text: 'You pressed keys to see what they do.' },
  'find-the-key': { text: 'You found the keys on the keyboard.' },
  'number-row': { text: 'You found the numbers on the keyboard.' },
  'arrow-key-maze': { text: 'You steered with the arrow keys.' },
  'space-and-enter': { text: 'You used Space and Enter.' },
  'big-letters': { text: 'You used Shift for big letters and marks.' },
  'type-the-word': { text: 'You typed the words.' },
  'type-your-name': { text: 'You typed your name.' },
  'put-the-cursor-there': { text: 'You moved the cursor to fix words.' },
  'typing-course': { text: 'You practiced typing with all your fingers.' },
  'fix-the-sentence': { text: 'You fixed the sentences.' },
  'shortcut-workshop': { text: 'You practiced keyboard shortcuts.' },
});
