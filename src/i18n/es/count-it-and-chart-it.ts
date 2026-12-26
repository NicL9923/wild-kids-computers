import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/toy-desktop/lessons/count-it-and-chart-it/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Cuenta y grafica' },
  goal: {
    text: 'Pone conteos en una tabla, ve cómo cambia la gráfica y ordena las filas para responder una pregunta.',
  },
  instruction: { text: 'Toca cada animal del prado para ponerlo en la gráfica.' },
  tableInstruction: { text: 'Escribe cuántos de cada uno ves. Mira cómo cambian las barras.' },
  sortInstruction: { text: 'Presiona Ordenar por cantidad para poner la fila más grande primero.' },
  askMost: { text: '¿Cuál tiene más?' },
  askFewest: { text: '¿Cuál tiene menos?' },
  meadowLabel: { text: 'Prado' },
  dataLabel: { text: 'Cosas para contar' },
  tableLabel: { text: 'Tabla' },
  chartLabel: { text: 'Gráfica' },
  thingColumn: { text: 'Cosa' },
  countColumn: { text: 'Cantidad' },
  checkTable: { text: 'Revisar tabla' },
  sortByCount: { text: 'Ordenar por cantidad' },
  countOneMore: { text: 'Sumar uno' },
  countOneLess: { text: 'Quitar uno' },
  checkCountsNudge: { text: 'Vuelve a contar esa fila y cambia el número.' },
  checkRowShort: { text: 'Contar otra vez' },
  tryMostMeadow: { text: 'Busca la fila con más imágenes o el número más grande.' },
  tryFewestMeadow: { text: 'Busca la fila con menos imágenes o el número más pequeño.' },
  tryMostBar: { text: 'Busca la barra más larga o el número más grande.' },
  tryFewestBar: { text: 'Busca la barra más corta o el número más pequeño.' },
});
