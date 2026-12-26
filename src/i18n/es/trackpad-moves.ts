import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/computer-skills/activities/trackpad-moves/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Movimientos en el panel táctil' },
  goal: { text: 'Desplaza con dos dedos en el panel táctil o con la rueda del mouse y toca para hacer clic.' },
  instruction: {
    text: 'Desliza dos dedos en el panel táctil para mirar alrededor. Busca las cosas escondidas y tócalas o haz clic.',
  },
  scrollDown: { text: 'Desplaza hacia abajo para buscar:' },
  scrollUp: { text: 'Desplaza hacia arriba para buscar:' },
  scrollRight: { text: 'Desplaza a la derecha para buscar:' },
  scrollLeft: { text: 'Desplaza a la izquierda para buscar:' },
  tapIt: { text: 'Ahí está. Toca la imagen con un dedo o haz clic en ella.' },
  swipeUp: { text: 'Desliza hacia arriba para buscar:' },
  swipeDown: { text: 'Desliza hacia abajo para buscar:' },
  swipeRight: { text: 'Desliza a la derecha para buscar:' },
  swipeLeft: { text: 'Desliza a la izquierda para buscar:' },
  tapFound: { text: 'Ahí está. Toca la imagen.' },
  fingerSwipes: { text: 'Un dedo desliza para moverse' },
  fingerTaps: { text: 'Un dedo toca' },
  twoFingers: { text: 'Dos dedos se deslizan para desplazar' },
  oneTap: { text: 'Un dedo toca o hace clic' },
  scene: { text: 'La escena. Desplaza para mirar alrededor.' },
});
