import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../app/closing/strings.ts';

export const translations = defineTranslations('es', strings, {
  heading: { text: 'Es hora de hacer otra cosa.' },
  choicesTitle: { text: '¿Qué sigue?' },
  choicesAbout: { text: 'Dar más tiempo, abrir el rincón para adultos o cerrar la app.' },
  choicesAboutMany: { text: 'Dar más tiempo, cambiar de jugador, abrir el rincón para adultos o cerrar la app.' },
  choicesAboutNoQuit: { text: 'Dar más tiempo o abrir el rincón para adultos.' },
  choicesAboutNoQuitMany: { text: 'Dar más tiempo, cambiar de jugador o abrir el rincón para adultos.' },
  moreTime: { text: 'Diez minutos más' },
  switchPlayer: { text: 'Cambiar jugador' },
  parentCorner: { text: 'Rincón para adultos' },
  closeApp: { text: 'Cerrar la app' },
  close: { text: 'Cerrar' },
});
