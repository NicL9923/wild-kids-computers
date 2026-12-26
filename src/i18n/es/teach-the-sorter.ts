import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/toy-desktop/lessons/teach-the-sorter/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Enseña al clasificador' },
  goal: {
    text: 'Ve que una computadora aprende de los ejemplos que le muestras y que sus respuestas cambian con ellos.',
  },
  instruction: { text: 'Esta máquina no sabe qué es una fruta. Muéstraselo.' },
  testInstruction: { text: 'Presiona Dejarla probar para ver cómo ordena cuatro imágenes nuevas.' },
  improveInstruction: { text: 'Agrega más ejemplos y prueba otra vez.' },
  fruitBox: { text: 'Fruta' },
  notFruitBox: { text: 'No es fruta' },
  starterLabel: { text: 'Imágenes para ordenar' },
  extraLabel: { text: 'Más ejemplos para agregar' },
  resultsLabel: { text: 'Respuestas de la máquina' },
  letItTry: { text: 'Dejarla probar' },
  addMore: { text: 'Agregar más ejemplos' },
  doneButton: { text: 'Listo' },
  needBothBoxes: { text: 'Pon al menos una imagen en cada caja primero.' },
  closestTo: { text: 'Más parecido a' },
  rightMark: { text: 'Acertó' },
  missMark: { text: 'No acertó' },
  allRight: { text: 'Ordenó las cuatro bien con tus ejemplos.' },
  checkLabels: { text: 'Un ejemplo está en la otra caja. Muévelo y prueba otra vez.' },
  needYellowFruit: { text: 'Adivinó con lo que le mostraste. Muéstrale una fruta amarilla.' },
  needGreenFruit: { text: 'Adivinó con lo que le mostraste. Muéstrale una fruta verde.' },
  needOrangeFruit: { text: 'Adivinó con lo que le mostraste. Muéstrale una fruta naranja.' },
  needMoreExamples: { text: 'Adivinó con lo que le mostraste. Agrega otro ejemplo y prueba otra vez.' },
});
