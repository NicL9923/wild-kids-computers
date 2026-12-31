import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('story-problems', {
  title: { text: 'Story problems' },
  goal: {
    text: 'Solves spoken math stories by finding a missing part, a difference, or a starting number.',
    silent: 'parent',
  },
  instruction: { text: 'Listen to the story and find the missing number.' },
  finishLine: { text: 'You solved every story problem.' },
  togetherLine: { text: 'Make up a quick missing-part story with snacks or toys at home.' },
  // Part-part-whole story segments.
  thereAre: { text: 'There are' },
  inAll: { text: 'in all.' },
  inFirstBox: { text: 'are in the first box. How many belong in the missing box?' },
  // Compare story segments.
  topRowHas: { text: 'The top row has' },
  bottomRowHas: { text: 'The bottom row has' },
  howManyMore: { text: 'How many more are in the top row?' },
  // Start-unknown story segments.
  someAtStart: { text: 'Some were there at the start.' },
  moreJoined: { text: 'more came. Now there are' },
  moreJoinedOne: { text: 'more came. Now there is' },
  wentAway: { text: 'went away. Now there are' },
  wentAwayOne: { text: 'went away. Now there is' },
  howManyStart: { text: 'How many were there at the start?' },
  // Spoken why lines for common first misses.
  whyBiggerThanWhole: { text: 'That is bigger than the whole. Look for the missing part.' },
  whyAddedBothRows: { text: 'Do not add both rows. Count only the extra ones in the top row.' },
  whyCheckStartSize: { text: 'Think if the start was bigger or smaller than the end.' },
  // Interactive helper & labels.
  wholeLabel: { text: 'Whole', silent: 'decorative' },
  partLabel: { text: 'Part', silent: 'decorative' },
  missingPartLabel: { text: 'Missing part', silent: 'decorative' },
  topRowLabel: { text: 'Top row', silent: 'decorative' },
  bottomRowLabel: { text: 'Bottom row', silent: 'decorative' },
  startLabel: { text: 'Start', silent: 'decorative' },
  changeLabel: { text: 'Change', silent: 'decorative' },
  endLabel: { text: 'Now', silent: 'decorative' },
  addCounter: { text: 'Add one to test', silent: 'decorative' },
  clearCounters: { text: 'Clear test counters', silent: 'decorative' },
  testCountersLabel: { text: 'Counters placed', silent: 'decorative' },
});
