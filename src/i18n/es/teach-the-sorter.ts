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

  compareGuessInstruction: {
    text: 'Mira los dos grupos de ejemplos. ¿Cuál clasificador crees que acertará más con las cuatro imágenes nuevas?',
  },
  compareMissingA: { text: 'Mira cómo lo hicieron los dos. ¿Qué faltó en el Clasificador A?' },
  compareMissingB: { text: 'Mira cómo lo hicieron los dos. ¿Qué faltó en el Clasificador B?' },
  sorterA: { text: 'Clasificador A' },
  sorterB: { text: 'Clasificador B' },
  testPicturesLabel: { text: 'Cuatro imágenes nuevas' },
  guessLead: { text: 'Adivina primero:' },
  compareTryAgain: {
    text: 'Mira las imágenes en que no acertó un clasificador y busca qué faltó en sus ejemplos.',
  },
  compareExplained: { text: 'Sí. Dejar fuera esos ejemplos hizo que no acertara.' },
  missingYellowFruits: { text: 'Frutas amarillas' },
  missingGreenFruits: { text: 'Frutas verdes' },
  missingOrangeFruits: { text: 'Frutas naranjas' },
  missingRedFruits: { text: 'Frutas rojas' },
  missingRedNonFruits: { text: 'Cosas rojas que no son fruta' },
  missingGreenNonFruits: { text: 'Cosas verdes que no son fruta' },
  missingOrangeNonFruits: { text: 'Cosas naranjas que no son fruta' },
  missingBlueNonFruits: { text: 'Cosas azules que no son fruta' },
  missingNonFruits: { text: 'Cosas que no son fruta' },
});
