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
  fixLabels: { text: 'Corregir las etiquetas' },
  doneButton: { text: 'Listo' },
  needBothBoxes: { text: 'Pon al menos una imagen en cada caja primero.' },
  changeFirst: { text: 'Cambia primero un ejemplo y prueba otra vez.' },
  closestTo: { text: 'Más parecido a' },
  rightMark: { text: 'Acertó' },
  missMark: { text: 'No acertó' },
  checkMark: { text: 'Revisar' },
  allRight: { text: 'Ordenó las cuatro bien con tus ejemplos.' },
  checkLabels: {
    text: 'El clasificador aprende lo que le enseñamos. Revisa la etiqueta que no corresponde.',
  },
  checkLabelsLucky: {
    text: 'Acertó por suerte. El clasificador aprende lo que le enseñamos. Revisa la etiqueta que no corresponde.',
  },
  tryAddingLead: { text: 'Adivinó con lo que le mostraste. Prueba agregar:' },
  needMoreExamples: { text: 'Adivinó con lo que le mostraste. Agrega otro ejemplo y prueba otra vez.' },
});
