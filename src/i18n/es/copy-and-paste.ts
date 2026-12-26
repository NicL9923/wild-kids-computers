import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/toy-desktop/lessons/copy-and-paste/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Copiar y pegar' },
  goal: {
    text: 'Pasa un número de una app a otra con copiar y pegar, desde el menú Editar y con atajos del teclado.',
  },
  instruction: { text: 'Copia el número de una app y pégalo en la otra.' },
  goalToNote: { text: 'Copia el resultado de la calculadora y pégalo en la nota.' },
  goalToCalculator: { text: 'Copia el número de la nota y pégalo en la calculadora.' },
  calculatorCopy: { text: 'Copia el resultado. Haz clic en la calculadora, luego en Editar y luego en Copiar.' },
  notePaste: { text: 'Ahora pégalo en la nota. Haz clic en la nota, luego en Editar y luego en Pegar.' },
  noteSelect: {
    text: 'Copia el número de la nota. Primero haz clic en la nota, luego en Editar y luego en Seleccionar todo.',
  },
  noteCopy: { text: 'Ahora haz clic en Editar y luego en Copiar.' },
  calculatorPaste: {
    text: 'Ahora pégalo en la calculadora. Haz clic en la calculadora, luego en Editar y luego en Pegar.',
  },
  calculatorCopyTouch: { text: 'Copia el resultado. Toca la calculadora, luego Editar y luego Copiar.' },
  notePasteTouch: { text: 'Ahora pégalo en la nota. Toca la nota, luego Editar y luego Pegar.' },
  noteSelectTouch: { text: 'Copia el número de la nota. Primero toca la nota, luego Editar y luego Seleccionar todo.' },
  noteCopyTouch: { text: 'Ahora toca Editar y luego Copiar.' },
  calculatorPasteTouch: { text: 'Ahora pégalo en la calculadora. Toca la calculadora, luego Editar y luego Pegar.' },
  calculatorCopyCtrl: {
    text: 'Copia el resultado. Haz clic en la calculadora, luego mantén Ctrl y presiona C.',
    speech: 'Copia el resultado. Haz clic en la calculadora, luego mantén Control y presiona C.',
  },
  notePasteCtrl: {
    text: 'Ahora pégalo en la nota. Haz clic en la nota, luego mantén Ctrl y presiona V.',
    speech: 'Ahora pégalo en la nota. Haz clic en la nota, luego mantén Control y presiona V.',
  },
  noteSelectCtrl: {
    text: 'Copia el número de la nota. Primero haz clic en la nota, luego mantén Ctrl y presiona A.',
    speech: 'Copia el número de la nota. Primero haz clic en la nota, luego mantén Control y presiona A.',
  },
  noteCopyCtrl: { text: 'Ahora mantén Ctrl y presiona C.', speech: 'Ahora mantén Control y presiona C.' },
  calculatorPasteCtrl: {
    text: 'Ahora pégalo en la calculadora. Haz clic en la calculadora, luego mantén Ctrl y presiona V.',
    speech: 'Ahora pégalo en la calculadora. Haz clic en la calculadora, luego mantén Control y presiona V.',
  },
  calculatorCopyCtrlTouch: {
    text: 'Copia el resultado. Toca la calculadora, luego toca Ctrl y C.',
    speech: 'Copia el resultado. Toca la calculadora, luego toca Control y C.',
  },
  notePasteCtrlTouch: {
    text: 'Ahora pégalo en la nota. Toca la nota, luego toca Ctrl y V.',
    speech: 'Ahora pégalo en la nota. Toca la nota, luego toca Control y V.',
  },
  noteSelectCtrlTouch: {
    text: 'Copia el número de la nota. Primero toca la nota, luego toca Ctrl y A.',
    speech: 'Copia el número de la nota. Primero toca la nota, luego toca Control y A.',
  },
  noteCopyCtrlTouch: { text: 'Ahora toca Ctrl y C.', speech: 'Ahora toca Control y C.' },
  calculatorPasteCtrlTouch: {
    text: 'Ahora pégalo en la calculadora. Toca la calculadora, luego toca Ctrl y V.',
    speech: 'Ahora pégalo en la calculadora. Toca la calculadora, luego toca Control y V.',
  },
  calculatorCopyCmd: { text: 'Copia el resultado. Haz clic en la calculadora, luego mantén Comando y presiona C.' },
  notePasteCmd: { text: 'Ahora pégalo en la nota. Haz clic en la nota, luego mantén Comando y presiona V.' },
  noteSelectCmd: {
    text: 'Copia el número de la nota. Primero haz clic en la nota, luego mantén Comando y presiona A.',
  },
  noteCopyCmd: { text: 'Ahora mantén Comando y presiona C.' },
  calculatorPasteCmd: {
    text: 'Ahora pégalo en la calculadora. Haz clic en la calculadora, luego mantén Comando y presiona V.',
  },
  calculatorCopyCmdTouch: { text: 'Copia el resultado. Toca la calculadora, luego toca Comando y C.' },
  notePasteCmdTouch: { text: 'Ahora pégalo en la nota. Toca la nota, luego toca Comando y V.' },
  noteSelectCmdTouch: { text: 'Copia el número de la nota. Primero toca la nota, luego toca Comando y A.' },
  noteCopyCmdTouch: { text: 'Ahora toca Comando y C.' },
  calculatorPasteCmdTouch: { text: 'Ahora pégalo en la calculadora. Toca la calculadora, luego toca Comando y V.' },
});
