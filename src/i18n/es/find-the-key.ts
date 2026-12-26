import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/computer-skills/activities/find-the-key/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Encuentra la tecla' },
  goal: { text: 'Encuentra una letra en el teclado y la presiona.' },
  instruction: { text: 'Encuentra esta letra en el teclado y presiónala.' },
  press: { text: 'Presiona la letra' },
  tapLetter: { text: 'Toca la letra' },
});
