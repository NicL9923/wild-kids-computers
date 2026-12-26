import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/computer-skills/activities/climb-the-tall-tree/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Sube al árbol alto' },
  goal: { text: 'Desplaza para ver más de una página con la rueda, el panel táctil, la barra o las teclas.' },
  instruction: { text: 'Desplaza hacia arriba por el árbol. Busca el animal de la imagen.' },
  find: { text: 'Desplaza y busca:' },
  higher: { text: 'Está más arriba. Desplaza hacia arriba.' },
  lower: { text: 'Está más abajo. Desplaza hacia abajo.' },
  swipeFind: { text: 'Desliza y busca:' },
  higherSwipe: { text: 'Está más arriba. Desliza hacia abajo para subir.' },
  lowerSwipe: { text: 'Está más abajo. Desliza hacia arriba.' },
  lookFor: { text: 'Busca' },
  tree: { text: 'El árbol alto' },
});
