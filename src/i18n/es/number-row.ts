import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/computer-skills/activities/number-row/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Fila de números' },
  goal: { text: 'Encuentra un número en la fila de números del teclado.' },
  instruction: { text: 'Presiona el número que aparece en la tarjeta.' },
  press: { text: 'Presiona el número' },
  tap: { text: 'Toca el número' },
});
