import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('teach-the-sorter', {
  title: { text: 'Teach the sorter' },
  goal: {
    text: 'Sees that a computer learns from the examples you show it, and that its guesses change with them.',
    silent: 'parent',
  },
  instruction: { text: 'This machine does not know what a fruit is. Show it.' },
  testInstruction: { text: 'Press Let it try to see how the machine sorts four new pictures.' },
  improveInstruction: { text: 'Add more examples, then try again.' },
  fruitBox: { text: 'Fruit' },
  notFruitBox: { text: 'Not fruit' },
  starterLabel: { text: 'Pictures to sort', silent: 'decorative' },
  extraLabel: { text: 'More examples to add', silent: 'decorative' },
  resultsLabel: { text: 'Machine guesses', silent: 'decorative' },
  letItTry: { text: 'Let it try' },
  addMore: { text: 'Add more examples' },
  fixLabels: { text: 'Fix the labels' },
  doneButton: { text: 'Done' },
  needBothBoxes: { text: 'Put at least one picture in each box first.' },
  changeFirst: { text: 'Change an example first, then try again.' },
  closestTo: { text: 'Closest to', silent: 'decorative' },
  rightMark: { text: 'Right', silent: 'decorative' },
  missMark: { text: 'Missed', silent: 'decorative' },
  checkMark: { text: 'Check', silent: 'decorative' },
  allRight: { text: 'It sorted all four right from your examples.' },
  checkLabels: { text: 'The sorter learns what we teach it. Check the label that is off.' },
  checkLabelsLucky: {
    text: 'It guessed right by luck. The sorter learns what we teach it. Check the label that is off.',
  },
  tryAddingLead: { text: 'It guessed from what you showed it. Try adding:' },
  needMoreExamples: { text: 'It guessed from what you showed it. Add another example and try again.' },
});
