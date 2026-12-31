import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../activityShell/strings.ts';

export const translations = defineTranslations('es', strings, {
  playAgain: { text: 'Jugar otra vez' },
  goBack: { text: 'Volver a los juegos' },
  pickAGame: { text: 'Elige un juego.' },
  pickAStep: { text: 'Elige uno para jugar.' },
  chooseActivity: { text: 'Elige una actividad.' },
  chooseLesson: { text: 'Elige una lección.' },
  nextPage: { text: 'Página siguiente' },
  pageBefore: { text: 'Página anterior' },
  playedLately: { text: 'Jugado hace poco' },
  nothingHereYet: { text: 'Aquí todavía no hay nada. Vuelve al prado.' },
  loading: { text: 'Preparando.' },
  notOpened: { text: 'Este juego no se abrió. Intenta de nuevo o vuelve.' },
  'computer-skills': { text: 'Habilidades de computadora' },
  'toy-desktop': { text: 'Computadora de juguete' },
  'early-learning': { text: 'Letras y números' },
  'early-learning-older': { text: 'Palabras y matemáticas' },
  'robot-painter': { text: 'Robot pintor' },
  'life-prep': { text: 'Preparación para la vida' },
  'group-letters': { text: 'Letras' },
  'group-numbers': { text: 'Números' },
  'group-shapes-and-body': { text: 'Formas y cuerpo' },
  'group-puzzles': { text: 'Rompecabezas' },
  'group-our-world': { text: 'Nuestro mundo' },
});
