import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/toy-desktop/lessons/undo-and-redo/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Deshacer y rehacer' },
  goal: {
    text: 'Deshace el último cambio con Deshacer y lo trae de vuelta con Rehacer, en el bloc de notas y la caja musical.',
  },
  instruction: { text: 'Deshaz el último cambio y luego tráelo de vuelta.' },
  goalDot: { text: 'Deshaz el último punto en la caja musical. Luego tráelo de vuelta.', allow: ['point'] },
  goalBoth: {
    text: 'Deshaz el último cambio en el bloc de notas y tráelo de vuelta. Luego haz lo mismo en la caja musical.',
  },
  undoWord: { text: 'Deshaz la última palabra. Haz clic en Editar y luego en Deshacer.' },
  undoDot: {
    text: 'Deshaz el último punto de la caja musical. Haz clic en Editar y luego en Deshacer.',
    allow: ['point'],
  },
  undoDotNext: {
    text: 'Ahora haz clic en la caja musical. Deshaz su último punto: haz clic en Editar y luego en Deshacer.',
    allow: ['point'],
  },
  redo: { text: 'Ahora tráelo de vuelta. Haz clic en Editar y luego en Rehacer.' },
  undoWordTouch: { text: 'Deshaz la última palabra. Toca Editar y luego Deshacer.' },
  undoDotTouch: {
    text: 'Deshaz el último punto de la caja musical. Toca Editar y luego Deshacer.',
    allow: ['point'],
  },
  undoDotNextTouch: {
    text: 'Ahora toca la caja musical. Deshaz su último punto: toca Editar y luego Deshacer.',
    allow: ['point'],
  },
  redoTouch: { text: 'Ahora tráelo de vuelta. Toca Editar y luego Rehacer.' },
  undoWordCtrl: {
    text: 'Deshaz la última palabra. Mantén Ctrl y presiona Z.',
    speech: 'Deshaz la última palabra. Mantén Control y presiona Z.',
  },
  undoDotCtrl: {
    text: 'Deshaz el último punto de la caja musical. Mantén Ctrl y presiona Z.',
    speech: 'Deshaz el último punto de la caja musical. Mantén Control y presiona Z.',
    allow: ['point'],
  },
  undoDotNextCtrl: {
    text: 'Ahora haz clic en la caja musical. Deshaz su último punto: mantén Ctrl y presiona Z.',
    speech: 'Ahora haz clic en la caja musical. Deshaz su último punto: mantén Control y presiona Z.',
    allow: ['point'],
  },
  redoCtrl: {
    text: 'Ahora tráelo de vuelta. Mantén Ctrl y Mayús, y presiona Z.',
    speech: 'Ahora tráelo de vuelta. Mantén Control y Mayúsculas, y presiona Z.',
  },
  redoWin: {
    text: 'Ahora tráelo de vuelta. Mantén Ctrl y presiona Y.',
    // A lone "Y" is read as the word for "and".
    speech: 'Ahora tráelo de vuelta. Mantén Control y presiona la ye.',
  },
  undoWordCtrlTouch: {
    text: 'Deshaz la última palabra. Toca Ctrl y Z.',
    speech: 'Deshaz la última palabra. Toca Control y Z.',
  },
  undoDotCtrlTouch: {
    text: 'Deshaz el último punto de la caja musical. Toca Ctrl y Z.',
    speech: 'Deshaz el último punto de la caja musical. Toca Control y Z.',
    allow: ['point'],
  },
  undoDotNextCtrlTouch: {
    text: 'Ahora toca la caja musical. Deshaz su último punto: toca Ctrl y Z.',
    speech: 'Ahora toca la caja musical. Deshaz su último punto: toca Control y Z.',
    allow: ['point'],
  },
  redoCtrlTouch: {
    text: 'Ahora tráelo de vuelta. Toca Ctrl, Mayús y Z.',
    speech: 'Ahora tráelo de vuelta. Toca Control, Mayúsculas y Z.',
  },
  redoWinTouch: {
    text: 'Ahora tráelo de vuelta. Toca Ctrl y Y.',
    speech: 'Ahora tráelo de vuelta. Toca Control y la ye.',
  },
  undoWordCmd: { text: 'Deshaz la última palabra. Mantén Comando y presiona Z.' },
  undoDotCmd: {
    text: 'Deshaz el último punto de la caja musical. Mantén Comando y presiona Z.',
    allow: ['point'],
  },
  undoDotNextCmd: {
    text: 'Ahora haz clic en la caja musical. Deshaz su último punto: mantén Comando y presiona Z.',
    allow: ['point'],
  },
  redoCmd: { text: 'Ahora tráelo de vuelta. Mantén Comando y Mayús, y presiona Z.' },
  undoWordCmdTouch: { text: 'Deshaz la última palabra. Toca Comando y Z.' },
  undoDotCmdTouch: {
    text: 'Deshaz el último punto de la caja musical. Toca Comando y Z.',
    allow: ['point'],
  },
  undoDotNextCmdTouch: {
    text: 'Ahora toca la caja musical. Deshaz su último punto: toca Comando y Z.',
    allow: ['point'],
  },
  redoCmdTouch: {
    text: 'Ahora tráelo de vuelta. Toca Comando, Mayús y Z.',
    speech: 'Ahora tráelo de vuelta. Toca Comando, Mayúsculas y Z.',
  },
});
