import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/computer-skills/activities/follow-the-trail/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Sigue el camino' },
  goal: { text: 'Mantiene el puntero sobre un camino desde el inicio hasta el final.' },
  instruction: { text: 'Ayuda al bichito a llegar a su flor. Avanza por el camino.' },
  findTheBug: { text: 'Encuentra el bichito y avanza por el camino desde ahí.' },
  slideInstruction: { text: 'Ayuda al bichito a llegar a su flor. Desliza tu dedo por el camino.' },
  putOnBug: { text: 'Pon tu dedo sobre el bichito y desliza por el camino.' },
});
