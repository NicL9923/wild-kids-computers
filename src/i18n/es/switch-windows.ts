import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/toy-desktop/lessons/switch-windows/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Cambiar de ventana' },
  goal: {
    text: 'Pasa una ventana escondida al frente y hace que una ventana llene la pantalla o baje a la barra.',
  },
  instruction: { text: 'Encuentra la ventana que escuchas y pásala al frente.' },
  findNotepad: { text: 'Encuentra la ventana del bloc de notas. Pásala al frente.' },
  findPictureViewer: { text: 'Encuentra la ventana de imágenes. Pásala al frente.' },
  findFileExplorer: { text: 'Encuentra la ventana de Archivos. Pásala al frente.' },
  findMusicBox: { text: 'Encuentra la ventana de la caja musical. Pásala al frente.' },
  findCalculator: { text: 'Encuentra la ventana de la calculadora. Pásala al frente.' },
  maximize: { text: 'Ahora haz que llene la pantalla. Haz clic en el botón cuadrado.' },
  minimize: { text: 'Ahora guárdala en la barra de abajo. Haz clic en el botón de línea.' },
  maximizeTouch: { text: 'Ahora haz que llene la pantalla. Toca el botón cuadrado.' },
  minimizeTouch: { text: 'Ahora guárdala en la barra de abajo. Toca el botón de línea.' },
  lookAtStrip: { text: 'Mira la barra de abajo. Cada ventana tiene un botón ahí.' },
});
