import { defineStrings } from '../../core/strings/defineStrings.ts';

/**
 * Shared spoken and decorative strings for the three deeper-play mechanics:
 * Find every way, Find the slip, and Make one for someone.
 */
export const strings = defineStrings('deeper-play', {
  // Find every way
  doneButton: { text: 'I found them all' },
  alreadyFound: { text: 'You already found that one.' },
  stillAnother: { text: 'There is still another way to find.' },
  tryGlowing: { text: 'Take a look at the glowing one.' },
  foundWaysLabel: { text: 'Ways you found', silent: 'decorative' },

  // Find the slip
  stepHasSlip: { text: 'You spotted the slip. Now pick how to fix it.' },
  notTheSlip: { text: 'That part is fine. Try another one.' },
  pickFix: { text: 'Pick how to fix this part.' },
  thanksFox: { text: 'Fox says, thank you for helping fix that.' },
  thanksOwl: { text: 'Owl says, thank you for helping fix that.' },
  thanksOtter: { text: 'Otter says, thank you for helping fix that.' },
  thanksBear: { text: 'Bear says, thank you for helping fix that.' },
  workedStepsLabel: { text: 'Worked steps', silent: 'decorative' },
  fixChoicesLabel: { text: 'Ways to fix it', silent: 'decorative' },
  slipFoundTag: { text: 'Slip found', silent: 'decorative' },
  fixedTag: { text: 'Fixed', silent: 'decorative' },

  // Make one for someone
  modePlay: { text: 'Play puzzles' },
  modeMake: { text: 'Make one for someone' },
  checkMyPuzzle: { text: 'Check my puzzle' },
  readyToShare: { text: 'Your puzzle can be solved. Hand the screen to someone to play it.' },
  playPuzzle: { text: 'Play this puzzle' },
  editPuzzle: { text: 'Change my puzzle' },
  makeAnother: { text: 'Make another puzzle' },
  savedOnDevice: { text: 'Saved on this device.' },
  savedListLabel: { text: 'Puzzles saved on this device', silent: 'decorative' },
  playSaved: { text: 'Play' },
  removeSaved: { text: 'Remove' },
  clearSaved: { text: 'Clear saved puzzles' },
  confirmClear: { text: 'Yes, clear all' },
  keepSaved: { text: 'Keep them' },
  clearPrompt: { text: 'Remove all saved puzzles?' },
  puzzleRemoved: { text: 'Puzzle removed.' },
  puzzlesCleared: { text: 'Saved puzzles cleared.' },
  bringBack: { text: 'Bring it back' },
  bringAllBack: { text: 'Bring them back' },
  shelfFull: { text: 'Your shelf is full with twelve puzzles. Remove one to make room for this one.' },
  someoneSolvedIt: { text: 'You solved this puzzle.' },
  puzzleSlot: { text: 'Saved puzzle' },
  modeSwitchLabel: { text: 'Play or make a puzzle', silent: 'decorative' },
  mazeNeedsWalls: { text: 'Add at least two walls so someone has a maze to solve.' },
  mazeNoPath: { text: 'The snack is blocked off. Open a square so there is a way through.' },
  mazeBuildPrompt: { text: 'Click or press squares to add walls, then check your maze.' },
  mazePlayPrompt: { text: 'Use the arrow keys or click open squares to reach the snack.' },
  mazeWallTile: { text: 'Wall', silent: 'decorative' },
  mazeOpenTile: { text: 'Open path', silent: 'decorative' },
  mazeStartTile: { text: 'Start', silent: 'decorative' },
  mazeGoalTile: { text: 'Snack', silent: 'decorative' },
  mazeGridLabel: { text: 'Maze grid', silent: 'decorative' },
});
