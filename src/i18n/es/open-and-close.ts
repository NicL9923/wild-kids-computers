import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/toy-desktop/lessons/open-and-close/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Abrir y cerrar' },
  goal: { text: 'Abre una app con un clic y cierra su ventana con el botón de cerrar.' },
  instruction: { text: 'Abre una app y luego cierra su ventana.' },
  openNotepad: { text: 'Haz clic en el bloc de notas para abrirlo.' },
  openPictureViewer: { text: 'Haz clic en la imagen para abrirla.' },
  openFileExplorer: { text: 'Haz clic en la carpeta Archivos para abrirla.' },
  openMusicBox: { text: 'Haz clic en la caja musical para abrirla.' },
  openCalculator: { text: 'Haz clic en la calculadora para abrirla.' },
  close: { text: 'Ahora cierra la ventana. Haz clic en la X.' },
  openNotepadTouch: { text: 'Toca el bloc de notas para abrirlo.' },
  openPictureViewerTouch: { text: 'Toca la imagen para abrirla.' },
  openFileExplorerTouch: { text: 'Toca la carpeta Archivos para abrirla.' },
  openMusicBoxTouch: { text: 'Toca la caja musical para abrirla.' },
  openCalculatorTouch: { text: 'Toca la calculadora para abrirla.' },
  closeTouch: { text: 'Ahora cierra la ventana. Toca la X.' },
});
