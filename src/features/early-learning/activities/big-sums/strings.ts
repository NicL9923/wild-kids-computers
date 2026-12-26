import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('big-sums', {
  title: { text: 'Big sums' },
  goal: {
    text: 'Adds and takes away numbers of two and three digits, one place value column at a time.',
    silent: 'parent',
  },
  add: { text: 'Add' },
  and: { text: 'and' },
  take: { text: 'Take' },
  awayFrom: { text: 'away from' },
  startOnes: { text: 'Start with the ones.' },
  hundred: { text: 'hundred' },
  ones: { text: 'Ones' },
  tens: { text: 'Tens' },
  hundreds: { text: 'Hundreds' },
  write: { text: 'Write' },
  andCarry: { text: 'and carry one.' },
  lentOne: { text: 'This column lent one away.' },
  borrow: { text: 'Borrow a ten from the next column.' },
  borrowHundred: { text: 'Borrow a hundred from the next column. That makes ten more tens.' },
  digits: { text: 'Digits to write with', silent: 'decorative' },
  answer: { text: 'The answer', silent: 'decorative' },
});
