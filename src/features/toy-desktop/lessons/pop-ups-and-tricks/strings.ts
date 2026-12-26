import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('pop-ups-and-tricks', {
  title: { text: 'Pop-ups and tricks' },
  goal: {
    text: 'Spots a pop-up that tries to trick: closes it without clicking inside, and tells a grown-up.',
    silent: 'parent',
  },
  instruction: { text: 'A pop-up may be a trick. Close it with the X. Then tell a grown-up.' },
  tellNow: { text: 'You closed it. Now tell a grown-up.' },
  closeNow: { text: 'The grown-up says thank you. Now close it with the X.' },
  thanks: { text: 'The grown-up says thank you for telling.' },
  trick: { text: 'That button is a trick. Do not click it. Close it with the X.' },
  trickTouch: { text: 'That button is a trick. Do not tap it. Close it with the X.' },
  popUp: { text: 'Pop-up', silent: 'decorative' },
  closeWindow: { text: 'Close the window' },
  tellGrownUp: { text: 'Tell a grown-up' },
  // The trick itself, which the lesson teaches a child to close.
  freeTablet: { text: 'You have won a free tablet! Click here to get it.', allow: ['winning'] },
  brokenComputer: { text: 'Your computer is broken! Click here to fix it.' },
  freeGame: { text: 'Here is a free game! Click here to play now.' },
  freePuppy: { text: 'Click here to get a free puppy!' },
  funnyVideo: { text: 'You have to see this video! Click here.' },
  getIt: { text: 'Get it' },
  fixIt: { text: 'Fix it' },
  playNow: { text: 'Play now' },
  yes: { text: 'Yes, please' },
  watch: { text: 'Watch' },
});
