import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('times-tables', {
  title: { text: 'Times tables' },
  goal: {
    text: 'Answers multiplication facts and finds missing factors, with rows of things to help.',
    silent: 'parent',
  },
  instruction: { text: 'How many are there in all? Pick the number.' },
  rowOf: { text: 'row of' },
  rowsOf: { text: 'rows of' },
  howMany: { text: 'How many in all?' },
  whatIs: { text: 'What is' },
  missingLeft: { text: 'What number times' },
  missingRight: { text: 'times what number equals' },
  equalsWord: { text: 'equals' },
  whyAdded: { text: 'You added those two numbers. Multiply equal rows instead.' },
});
