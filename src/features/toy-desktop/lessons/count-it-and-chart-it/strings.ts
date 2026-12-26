import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('count-it-and-chart-it', {
  title: { text: 'Count it and chart it' },
  goal: {
    text: 'Puts counts into a table, watches a chart change with them, and sorts the rows to answer a question.',
    silent: 'parent',
  },
  instruction: { text: 'Tap each animal in the meadow to put it in the chart.' },
  tableInstruction: { text: 'Type how many of each thing you see. Watch the bars change.' },
  sortInstruction: { text: 'Press Sort by count to put the biggest row first.' },
  askMost: { text: 'Which one has the most?' },
  askFewest: { text: 'Which one has the fewest?' },
  meadowLabel: { text: 'Meadow', silent: 'decorative' },
  dataLabel: { text: 'Things to count', silent: 'decorative' },
  tableLabel: { text: 'Table', silent: 'decorative' },
  chartLabel: { text: 'Chart', silent: 'decorative' },
  thingColumn: { text: 'Thing', silent: 'decorative' },
  countColumn: { text: 'Count', silent: 'decorative' },
  checkTable: { text: 'Check table' },
  sortByCount: { text: 'Sort by count' },
  countOneMore: { text: 'Add one', silent: 'decorative' },
  countOneLess: { text: 'Take away one', silent: 'decorative' },
  checkCountsNudge: { text: 'Count that row again and change the number.' },
  tryMost: { text: 'Look for the tallest bar or biggest number.' },
  tryFewest: { text: 'Look for the shortest bar or smallest number.' },
});
