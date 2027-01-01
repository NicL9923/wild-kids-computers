import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('robot-free-draw', {
  title: { text: 'Robot drawing' },
  goal: {
    text: 'Plays freely with the robot blocks and sees what each program draws. There is nothing to solve.',
    silent: 'parent',
  },
  instruction: { text: 'Make the robot draw anything you like.' },
  modeDraw: { text: 'Draw freely' },
  makePrompt: { text: 'Tap arrows to build a robot picture, then check your puzzle.' },
  playPrompt: { text: 'Build arrows to match the dashed picture, then press Check.' },
  tooShort: { text: 'Add at least two arrow steps first.' },
  hitsEdge: { text: 'That path goes past the paper edge. Undo a step and turn another way.' },
  needsLines: { text: 'Draw at least two different lines so someone has a picture to match.' },
  notMatchYet: { text: 'That drawing does not match the dashed lines yet. Try changing a step.' },
  dirUp: { text: 'Up' },
  dirRight: { text: 'Right' },
  dirDown: { text: 'Down' },
  dirLeft: { text: 'Left' },
  undoStep: { text: 'Undo step' },
  clearSteps: { text: 'Start over' },
  checkAttempt: { text: 'Check drawing' },
  arrowsLabel: { text: 'Arrow steps', silent: 'decorative' },
  previewLabel: { text: 'Robot picture preview', silent: 'decorative' },
});
