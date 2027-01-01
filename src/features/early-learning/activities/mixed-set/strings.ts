import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('mixed-set', {
  title: { text: 'Short mixed set' },
  goal: {
    text: 'Practices one round each from three games the child already knows to strengthen recall across skills.',
    silent: 'parent',
  },
  instruction: { text: 'Play one round each from three games you already know.' },
  finishLine: { text: 'You finished a short mix of three games you know.' },
  togetherLine: { text: 'Ask which of the three games felt easiest today and which one took more thinking.' },
  playThreeFirst: { text: 'Play three games first, then open this set for a short mix of them.' },
  tryAgain: { text: 'Try again' },
  loadFailed: { text: 'This game did not open right away. Try again.' },
  setProgressLabel: { text: 'Games in this mixed set', silent: 'decorative' },
});
