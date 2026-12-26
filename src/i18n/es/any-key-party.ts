import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/computer-skills/activities/any-key-party/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Fiesta de cualquier tecla' },
  goal: { text: 'Presiona teclas del teclado y ve que cada una hace algo.' },
  instruction: { text: 'Presiona cualquier tecla del teclado. Cada tecla trae un amigo.' },
  tapInstruction: { text: 'Toca cualquier tecla. Cada tecla trae un amigo.' },
  useKeys: { text: 'Presiona una tecla del teclado.' },
  useScreenKeys: { text: 'Toca una tecla del teclado.' },
  meadow: { text: 'El prado de la fiesta' },
});
