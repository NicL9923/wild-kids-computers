import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('what-comes-next', {
  title: { text: 'What comes next' },
  goal: { text: 'Sees a pattern that repeats or grows and tells what comes next.', silent: 'parent' },
  instruction: { text: 'The pictures make a pattern. What comes next? Pick it.' },
  growInstruction: { text: 'Look at how the pattern grows. What comes next? Pick it.' },
  pattern: { text: 'The pattern', silent: 'decorative' },
  next: { text: 'The empty box', silent: 'decorative' },
  choices: { text: 'What can come next', silent: 'decorative' },
  ruleAddOne: { text: 'One more each time.', allow: ['keep-playing'] },
  ruleAddTwo: { text: 'Two more each time.' },
  ruleAddThree: { text: 'Three more each time.' },
  ruleAddFour: { text: 'Four more each time.' },
  ruleAddFive: { text: 'Five more each time.' },
  ruleDouble: { text: 'Double each time.' },
  ruleTimesThree: { text: 'Times three each time.' },
  ruleStaircase: { text: 'Each step adds one taller column.' },
  ruleSquares: { text: 'Each square grows by one on every side.' },
  ruleGrowingStep: { text: 'Each jump is one bigger than the last.' },
});
