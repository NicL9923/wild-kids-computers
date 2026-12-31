import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('number-machine', {
  title: { text: 'Number machine' },
  goal: {
    text: 'Predicts outputs, discovers the hidden rule of an input and output machine, and solves for missing inputs.',
    silent: 'parent',
  },
  outputInstruction: { text: 'Follow the machine rule. What number comes out?' },
  ruleInstruction: { text: 'Look at every row in the table. Which rule is inside the machine?' },
  inputInstruction: { text: 'Work backward through the machine. What number went in?' },
  finishLine: { text: 'You cracked the number machine.' },
  togetherLine: { text: 'Play guess-my-rule out loud: one person says a number and the other applies a secret rule.' },
  whyCheckEveryRow: { text: 'Check that your rule works on every row in the table, not just one.' },
  whyWorkBackward: { text: 'Do the opposite of the rule to work backward from the output.' },
  inLabel: { text: 'In', silent: 'decorative' },
  outLabel: { text: 'Out', silent: 'decorative' },
  arrow: { text: '→', silent: 'decorative' },
  machineLabel: { text: 'Rule machine', silent: 'decorative' },
  ruleLabel: { text: 'Rule', silent: 'decorative' },
  thenPlus: { text: 'then plus' },
  addWord: { text: 'Add' },
  takeAwayWord: { text: 'Take away' },
  timesWord: { text: 'Multiply by' },
  choicesLabel: { text: 'Answers to choose from', silent: 'decorative' },
});
