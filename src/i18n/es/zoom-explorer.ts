import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/computer-skills/activities/zoom-explorer/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Explorador de lupa' },
  goal: { text: 'Acerca para ver cosas pequeñas de cerca y vuelve a alejar.' },
  instruction: { text: 'Acerca la vista para encontrar las cosas pequeñitas y haz clic en ellas.' },
  findTiny: { text: 'Acerca y busca cada dibujo pequeño:' },
  tooSmall: { text: 'Es muy pequeño para atraparlo. Acerca más con el botón de más.' },
  zoomOut: { text: '¡Encontraste todo! Ahora aleja por completo.' },
  spreadFind: { text: 'Separa dos dedos y busca cada dibujo pequeño:' },
  tooSmallTouch: { text: 'Es muy pequeño para atraparlo. Separa dos dedos para acercar.' },
  zoomOutTouch: { text: '¡Encontraste todo! Ahora pellizca para alejar por completo.' },
  zoomInButton: { text: 'Acercar' },
  zoomOutButton: { text: 'Alejar' },
  lookFor: { text: 'Busca' },
  picture: { text: 'La imagen grande. Desplaza para mirar alrededor.' },
});
