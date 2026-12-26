import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/computer-skills/activities/space-and-enter/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Espacio y Enter' },
  goal: { text: 'Presiona Espacio para saltar y Enter para abrir, y distingue las dos teclas.' },
  instruction: {
    text: 'Ayuda al animal a llegar a casa. Presiona Espacio para saltar. Presiona Enter para abrir puertas.',
  },
  instructionMac: {
    text: 'Ayuda al animal a llegar a casa. Presiona Espacio para saltar. Presiona Retorno para abrir puertas.',
  },
  tapStart: { text: 'Ayuda al animal a llegar a casa. Toca Espacio para saltar. Toca Enter para abrir puertas.' },
  tapStartMac: { text: 'Ayuda al animal a llegar a casa. Toca Espacio para saltar. Toca Retorno para abrir puertas.' },
  tapSpace: { text: 'Toca Espacio para saltar.' },
  tapEnterGate: { text: 'Toca Enter para abrir la reja.' },
  tapEnterGateMac: { text: 'Toca Retorno para abrir la reja.' },
  tapEnterHome: { text: 'Toca Enter para abrir la puerta.' },
  tapEnterHomeMac: { text: 'Toca Retorno para abrir la puerta.' },
  pressSpace: { text: 'Presiona Espacio para saltar.' },
  pressEnterGate: { text: 'Presiona Enter para abrir la reja.' },
  pressEnterGateMac: { text: 'Presiona Retorno para abrir la reja.' },
  pressEnterHome: { text: 'Presiona Enter para abrir la puerta.' },
  pressEnterHomeMac: { text: 'Presiona Retorno para abrir la puerta.' },
  spaceIsLong: { text: 'Espacio es la tecla larga de abajo.' },
  enterIsBig: { text: 'Enter es la tecla grande de la derecha.' },
  enterIsBigMac: { text: 'Retorno es la tecla grande de la derecha.' },
  gate: { text: 'Reja' },
  home: { text: 'Casa' },
  path: { text: 'El camino a casa' },
});
