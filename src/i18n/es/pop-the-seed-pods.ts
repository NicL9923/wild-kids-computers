import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/computer-skills/activities/pop-the-seed-pods/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Revienta las cápsulas de semillas' },
  goal: { text: 'Hace clic en un objetivo grande que se queda quieto.' },
  instruction: { text: 'Haz clic en una cápsula de semillas para reventarla.' },
  tapInstruction: { text: 'Toca una cápsula de semillas para reventarla.' },
  clickHow: { text: 'Presiona el botón con tu dedo índice. Eso es hacer clic.' },
  pod: { text: 'Cápsula de semillas' },
});
