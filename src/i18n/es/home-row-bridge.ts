import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/computer-skills/activities/home-row-bridge/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Puente a la fila guía' },
  goal: {
    text: 'Apoya los dedos índice en F y J y escribe palabras cortas de la fila guía con ayuda visual, sin cronómetro ni presión de velocidad.',
  },
  instruction: {
    text: 'Apoya tus dedos índice en F y J, y escribe cada palabra con el dedo que se muestra.',
  },
  instructionTouch: {
    text: 'Encuentra F y J en la fila del medio y toca cada palabra con el dedo que se muestra.',
  },
  restWarmup: {
    text: 'Siente las marquitas en F y J. Presiona F y J para empezar.',
  },
  restWarmupTouch: {
    text: 'Encuentra F y J en la fila del medio. Toca F y J para empezar.',
  },
  restReady: { text: 'Fila guía lista.' },
  lookAtScreen: { text: 'Tus dedos ya conocen estas teclas. Intenta mirar la pantalla al escribir.' },
  wordDone: { text: 'Muy bien escrito.' },
  capsLock: { text: 'Bloq Mayús está activado. Presiona Bloq Mayús para apagarlo.' },
  wordArea: { text: 'Palabra para escribir' },
  restBadgeF: { text: 'F' },
  restBadgeJ: { text: 'J' },
  finishLine: { text: 'Tus dedos encontraron su lugar en el teclado.' },
  togetherLine: { text: 'Pídele que cierre los ojos y encuentre las marquitas de F y J con el tacto.' },

  leftLittle: { text: 'meñique izquierdo' },
  leftRing: { text: 'anular izquierdo' },
  leftMiddle: { text: 'dedo medio izquierdo' },
  leftPointer: { text: 'índice izquierdo' },
  rightPointer: { text: 'índice derecho' },
  rightMiddle: { text: 'dedo medio derecho' },
  rightRing: { text: 'anular derecho' },
  rightLittle: { text: 'meñique derecho' },
  thumb: { text: 'pulgar' },

  w_ff: { text: 'ff' },
  w_jj: { text: 'jj' },
  w_fj: { text: 'fj' },
  w_jf: { text: 'jf' },
  w_ffj: { text: 'ffj' },
  w_jjf: { text: 'jjf' },
  w_fjf: { text: 'fjf' },
  w_jfj: { text: 'jfj' },

  w_df: { text: 'df' },
  w_jk: { text: 'jk' },
  w_fd: { text: 'fd' },
  w_kj: { text: 'kj' },
  w_dk: { text: 'dk' },
  w_kd: { text: 'kd' },
  w_fdk: { text: 'fdk' },
  w_jkd: { text: 'jkd' },

  // Spanish home-row words using only a s d f j k l (no accents needed).
  w_as: { text: 'al' },
  w_all: { text: 'la' },
  w_ask: { text: 'las' },
  w_dad: { text: 'sal' },
  w_lad: { text: 'ala' },
  w_add: { text: 'dada' },
  w_lass: { text: 'sala' },
  w_fall: { text: 'faja' },

  w_flask: { text: 'alas' },
  w_salad: { text: 'salsa' },
  w_falls: { text: 'falsa' },
  w_asks: { text: 'falda' },
  w_adds: { text: 'salas' },
  w_dads: { text: 'laja' },
  w_lads: { text: 'ajada' },
  w_salads: { text: 'fajas' },

  // Spanish home-row words adding g and h.
  w_had: { text: 'gala' },
  w_glad: { text: 'hada' },
  w_half: { text: 'haga' },
  w_flag: { text: 'saga' },
  w_hall: { text: 'gasa' },
  w_dash: { text: 'halaga' },
  w_glass: { text: 'alhaja' },
  w_flash: { text: 'hadas' },

  // Spanish two-word home-row phrases.
  p_askDad: { text: 'la sala' },
  p_gladLad: { text: 'la gala' },
  p_halfGlass: { text: 'las hadas' },
  p_allFlags: { text: 'la salsa' },
  p_addDash: { text: 'la falda' },
  p_aSalad: { text: 'las alas' },
  p_aHall: { text: 'sal dada' },
  p_dadAsks: { text: 'la gasa' },

  // Spanish longer home-row phrases.
  p_dadSalad: { text: 'haga la salsa' },
  p_gladAsks: { text: 'la salsa da sal' },
  p_flagsFlash: { text: 'haga las faldas' },
  p_glassFalls: { text: 'la falda falsa' },
  p_dadDash: { text: 'halaga a las hadas' },
  p_ladFlask: { text: 'salga a la sala' },
});
