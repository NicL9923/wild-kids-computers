import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('shape-builder', {
  title: { text: 'Shape builder' },
  goal: {
    text: 'Builds a picture from shapes by matching and turning each shape to fit its outline.',
    silent: 'parent',
  },
  instruction: { text: 'Put each shape on its outline to finish the picture.' },
  turnInstruction: { text: 'Turn any sideways shape so it fits, then put each shape on its outline.' },
  turnButton: { text: 'Turn', silent: 'decorative' },
  turnHint: { text: 'Try turning this shape first.' },
  robot: { text: 'robot' },
  picture: { text: 'The picture', silent: 'decorative' },
  tray: { text: 'Shapes to place', silent: 'decorative' },
});
