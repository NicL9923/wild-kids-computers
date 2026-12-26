import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/computer-skills/activities/knock-knock/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Toc, toc' },
  goal: { text: 'Hace doble clic: dos clics rápidos en el mismo lugar.' },
  instruction: {
    text: 'Haz clic dos veces rápido en una puerta para abrirla.',
    allow: ['countdown'],
  },
  twoQuick: {
    text: 'Un clic toca la puerta. Haz clic dos veces rápido para abrirla.',
    allow: ['countdown'],
  },
  tapInstruction: {
    text: 'Toca una puerta dos veces rápido para abrirla.',
    allow: ['countdown'],
  },
  tapTwice: {
    text: 'Un toque llama a la puerta. Toca dos veces rápido para abrirla.',
    allow: ['countdown'],
  },
  door: { text: 'Puerta' },
});
