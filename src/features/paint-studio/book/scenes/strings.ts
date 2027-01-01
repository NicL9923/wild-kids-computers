import { defineStrings } from '../../../../core/strings/defineStrings.ts';

/** Spoken strings for putting a sticker scene or robot drawing directly onto a book page. */
export const strings = defineStrings('make-a-book-scenes', {
  sourceTabsLabel: { text: 'Picture source', silent: 'decorative' },
  paintingsTab: { text: 'Paintings' },
  scenesTab: { text: 'Sticker scenes' },
  robotTab: { text: 'Robot drawing' },
  pickScene: { text: 'Pick a sticker scene' },
  addRobotDrawing: { text: 'Use my robot drawing' },
  noScenesYet: { text: 'Make a sticker scene first, then add it to your book.' },
  noRobotYet: { text: 'Draw with the robot first, then add it to your book.' },
  goStickers: { text: 'Open sticker scenes' },
  goRobot: { text: 'Open robot drawing' },
  putInBook: { text: 'Put in a book' },
  bookAddFailed: { text: 'That picture could not be added right now. Try again.' },
});
