import { defineStrings } from '../../../core/strings/defineStrings.ts';

/**
 * One short spoken line per toy-desktop activity about what the child just did. The finish
 * screen says it after "All done." A registry test fails when an activity has none.
 */
export const strings = defineStrings('finish-toy-desktop', {
  'open-and-close': { text: 'You opened and closed windows.' },
  'wake-charge-sleep': { text: 'You woke the device, charged it, and put it to sleep.' },
  'move-and-resize': { text: 'You moved and resized windows.' },
  'switch-windows': { text: 'You switched between windows.' },
  menus: { text: 'You found commands in the menus.' },
  controls: { text: 'You tried the buttons, boxes, and sliders.' },
  'files-and-folders': { text: 'You worked with files and folders.' },
  'one-click-or-two': { text: 'You chose when to click once or twice.' },
  'find-it': { text: 'You searched for files.' },
  'save-and-open': { text: 'You saved a file and opened it again.' },
  'copy-and-paste': { text: 'You copied and pasted between apps.' },
  trash: { text: 'You used the trash and brought a file back.' },
  'undo-and-redo': { text: 'You used undo and redo.' },
  'fix-it': { text: 'You figured out what needed fixing.' },
  'parts-of-a-computer': { text: 'You named the parts of a computer.' },
  'in-and-out': { text: 'You sorted what goes in and what comes out.' },
  'secrets-stay-secret': { text: 'You sorted what stays private and what you can share.' },
  'messages-and-strangers': { text: 'You decided what to do with each message.' },
  'person-or-computer': { text: 'You looked for clues about who wrote each message.' },
  'pop-ups-and-tricks': { text: 'You stopped and told a grown-up about trick pop-ups.' },
  'mine-yours-ask-first': { text: 'You practiced asking before you share.' },
  'teach-the-sorter': { text: 'You taught the sorter with examples and checked its guesses.' },
  'count-it-and-chart-it': { text: 'You put counts into a table and read the chart.' },
  'toy-computer-jobs': { text: 'You finished a job with the toy apps.' },
  'toy-desktop-free-play': { text: 'You explored the toy computer.' },
  'the-toy-web': { text: 'You found your way around the toy web.' },
  'is-it-real': { text: 'You looked for clues before you decided.' },
});
