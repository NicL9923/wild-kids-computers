import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/computer-skills/activities/shell-buttons/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: '¿Para qué sirven estos botones?' },
  goal: { text: 'Reconoce los botones de volver, repetir, sonido y siguiente página en cada pantalla.' },
  instruction: { text: 'Presiona el botón que lo dice otra vez.' },
  promptReplayTouch: { text: 'Toca el botón que lo dice otra vez.' },
  promptSoundOff: { text: 'Apaga el sonido.' },
  promptSoundOn: { text: 'Ahora enciende el sonido.' },
  promptNext: { text: 'Ve a la siguiente página.' },
  promptExit: { text: 'Presiona la puerta para salir.' },
  promptExitTouch: { text: 'Toca la puerta para salir.' },
  nextPage: { text: 'Página siguiente' },
  pretendGame: { text: 'Juego de prueba' },
});
