import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/computer-skills/activities/catch-the-fireflies/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Atrapa las luciérnagas' },
  goal: { text: 'Hace clic en un blanco que se mueve.' },
  instruction: { text: 'Haz clic en una luciérnaga para atraparla.' },
  tapInstruction: { text: 'Toca una luciérnaga para atraparla.' },
  firefly: { text: 'Luciérnaga' },
});
