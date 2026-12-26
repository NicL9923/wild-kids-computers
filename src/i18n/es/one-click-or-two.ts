import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/toy-desktop/lessons/one-click-or-two/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: '¿Un clic o dos?' },
  goal: { text: 'Aprende cuándo una computadora real elige un archivo con un clic y lo abre con dos clics.' },
  instruction: { text: 'Un clic elige un archivo. Haz clic en el zorro para elegirlo.' },
  pickFox: { text: 'Haz clic en el zorro para elegirlo.' },
  pickOwl: { text: 'Haz clic en el búho para elegirlo.' },
  pickBoat: { text: 'Haz clic en el barco para elegirlo.' },
  pickSunflower: { text: 'Haz clic en el girasol para elegirlo.' },
  pickRainbow: { text: 'Haz clic en el arcoíris para elegirlo.' },
  pickTractor: { text: 'Haz clic en el tractor para elegirlo.' },
  openFox: { text: 'Ahora abre el zorro. Haz clic dos veces rápido.', allow: ['countdown'] },
  openOwl: { text: 'Ahora abre el búho. Haz clic dos veces rápido.', allow: ['countdown'] },
  openBoat: { text: 'Ahora abre el barco. Haz clic dos veces rápido.', allow: ['countdown'] },
  openSunflower: { text: 'Ahora abre el girasol. Haz clic dos veces rápido.', allow: ['countdown'] },
  openRainbow: { text: 'Ahora abre el arcoíris. Haz clic dos veces rápido.', allow: ['countdown'] },
  openTractor: { text: 'Ahora abre el tractor. Haz clic dos veces rápido.', allow: ['countdown'] },
  tapFox: { text: 'Toca el zorro una vez para abrirlo.' },
  tapOwl: { text: 'Toca el búho una vez para abrirlo.' },
  tapBoat: { text: 'Toca el barco una vez para abrirlo.' },
  tapSunflower: { text: 'Toca el girasol una vez para abrirlo.' },
  tapRainbow: { text: 'Toca el arcoíris una vez para abrirlo.' },
  tapTractor: { text: 'Toca el tractor una vez para abrirlo.' },
  wrongFile: { text: 'Prueba la otra imagen.' },
  hintTwoClicks: { text: 'Haz clic en la misma imagen dos veces rápido.', allow: ['countdown'] },
});
