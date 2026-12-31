import { defineStrings } from '../core/strings/defineStrings.ts';

/** The words of the frame every activity shares: its controls, the finish screen, and the area screen. */
export const strings = defineStrings('activity-shell', {
  playAgain: { text: 'Play again' },
  goBack: { text: 'Go back to the games' },
  tryWithGrownUp: { text: 'Try this with a grown-up.' },
  pickAGame: { text: 'Pick a game.' },
  pickAStep: { text: 'Pick one to play.' },
  // The oldest band's words for the same two choices.
  chooseActivity: { text: 'Choose an activity.' },
  chooseLesson: { text: 'Choose a lesson.' },
  nextPage: { text: 'Next page' },
  pageBefore: { text: 'Page before' },
  playedLately: { text: 'Played lately' },
  somethingNewOffer: { text: 'Here is something new. You can go back any time.' },
  seeAll: { text: 'See all' },
  nothingHereYet: { text: 'Nothing here yet. Go back to the meadow.' },
  loading: { text: 'Getting ready.', silent: 'decorative' },
  notOpened: { text: 'This game did not open. Try again, or go back.' },
  // Area names, spoken when an area screen opens.
  'computer-skills': { text: 'Computer skills' },
  'toy-desktop': { text: 'Toy computer' },
  'early-learning': { text: 'Letters and numbers' },
  'early-learning-older': { text: 'Words and math' },
  'robot-painter': { text: 'Robot painter' },
  'life-prep': { text: 'Life prep' },
  // Early-learning group names, shown on picture tabs and spoken when a group opens.
  'group-letters': { text: 'Letters' },
  'group-numbers': { text: 'Numbers' },
  'group-shapes-and-body': { text: 'Shapes and body' },
  'group-puzzles': { text: 'Puzzles' },
  'group-our-world': { text: 'Our world' },
});
