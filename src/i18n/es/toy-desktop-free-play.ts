import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/toy-desktop/activities/toy-desktop-free-play/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Juega en la computadora de juguete' },
  goal: {
    text: 'Explora ventanas, menús, archivos y apps pequeñas en una computadora de juego, sin una meta que cumplir.',
  },
  instruction: { text: 'Esta es una computadora de juguete. Haz clic en una imagen de la pantalla para abrirla.' },
  instructionTouch: { text: 'Esta es una computadora de juguete. Toca una imagen de la pantalla para abrirla.' },
});
