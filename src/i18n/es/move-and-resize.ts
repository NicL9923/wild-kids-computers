import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/toy-desktop/lessons/move-and-resize/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Mover y cambiar tamaño' },
  goal: {
    text: 'Mueve una ventana desde su barra de título y cambia su tamaño desde la esquina para que encaje en un lugar marcado.',
  },
  instruction: { text: 'Mueve la ventana dentro del recuadro punteado. Tómala de su barra de título.' },
  resize: { text: 'Ahora ajústala al nuevo recuadro. Jala la esquina de abajo a la derecha.' },
  moveCloser: { text: 'Alinea la ventana con el recuadro punteado.' },
  resizeCloser: { text: 'Jala la esquina hasta que la ventana llene el recuadro.' },
});
