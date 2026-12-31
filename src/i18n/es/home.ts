import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../app/home/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'El prado' },
  instruction: { text: 'Elige un lugar para jugar.' },
  choosePlace: { text: 'Elige adónde ir.' },
  'place-paint-studio': { text: 'Estudio de pintura' },
  'place-early-learning': { text: 'Letras y números' },
  'place-early-learning-older': { text: 'Palabras y matemáticas' },
  'place-toy-desktop': { text: 'Computadora de juguete' },
  'place-computer-skills': { text: 'Habilidades de computadora' },
  'place-robot-painter': { text: 'Robot pintor' },
  'place-life-prep': { text: 'Preparación para la vida' },
  askGrownUp: { text: 'Pídele a un adulto que abra un lugar para jugar.' },
  changePlayer: { text: 'Cambiar jugador' },
});
