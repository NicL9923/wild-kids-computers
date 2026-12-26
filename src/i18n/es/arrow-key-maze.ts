import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/computer-skills/activities/arrow-key-maze/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Laberinto de flechas' },
  goal: { text: 'Usa las teclas de flecha para moverse arriba, abajo, a la izquierda y a la derecha.' },
  instruction: { text: 'Presiona las teclas de flecha para llevar al animal hasta su merienda.' },
  tapInstruction: { text: 'Toca las flechas para llevar al animal hasta su merienda.' },
  tapArrows: { text: 'Toca las flechas. Cada una mueve hacia un lado diferente.' },
  arrowKeys: { text: 'Presiona las teclas de flecha. Tienen flechitas dibujadas.' },
  thisWay: { text: 'Prueba esta flecha.' },
  arrows: { text: 'Las teclas de flecha' },
});
