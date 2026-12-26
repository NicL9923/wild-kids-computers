import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('press-and-hold', {
  title: { text: 'Press and hold' },
  goal: { text: 'Holds a button down until a flower grows, then lets go.', silent: 'parent' },
  instruction: { text: 'Hold the button on the watering can until the flower opens.' },
  touchInstruction: { text: 'Hold your finger on the watering can until the flower opens.' },
  wateringCan: { text: 'Watering can', silent: 'decorative' },
  keepHolding: { text: 'Keep holding until it opens.' },
});
