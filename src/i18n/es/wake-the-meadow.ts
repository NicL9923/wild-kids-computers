import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/computer-skills/activities/wake-the-meadow/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Despierta el prado' },
  goal: { text: 'Mueve el puntero y ve que la pantalla responde de inmediato.' },
  instruction: { text: 'Pasa por el pasto para despertar las flores.' },
  slideInstruction: { text: 'Desliza tu dedo por el pasto para despertar las flores.' },
});
