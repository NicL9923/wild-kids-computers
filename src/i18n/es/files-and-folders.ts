import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/toy-desktop/lessons/files-and-folders/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Archivos y carpetas' },
  goal: { text: 'Abre carpetas, mueve un archivo a su carpeta y crea una carpeta nueva con nombre.' },
  instruction: { text: 'Pon un archivo en su carpeta y luego crea una carpeta nueva.' },
  goalPicture: { text: 'Pon la imagen en su carpeta, ábrela y luego crea una carpeta nueva con nombre.' },
  goalTune: { text: 'Pon la melodía en su carpeta, ábrela y luego crea una carpeta nueva con nombre.' },
  goalNote: { text: 'Pon la nota en su carpeta, ábrela y luego crea una carpeta nueva con nombre.' },
  goHome: { text: 'Primero vuelve al inicio. Haz clic en Inicio.' },
  goHomeTouch: { text: 'Primero vuelve al inicio. Toca Inicio.' },
  movePicture: {
    text: 'Pon la imagen en la carpeta Imágenes. Haz clic en sus puntos y luego en la carpeta.',
    allow: ['point'],
  },
  moveTune: {
    text: 'Pon la melodía en la carpeta Música. Haz clic en sus puntos y luego en la carpeta.',
    allow: ['point'],
  },
  moveNote: {
    text: 'Pon la nota en la carpeta Notas. Haz clic en sus puntos y luego en la carpeta.',
    allow: ['point'],
  },
  movePictureTouch: {
    text: 'Pon la imagen en la carpeta Imágenes. Toca sus puntos y luego la carpeta.',
    allow: ['point'],
  },
  moveTuneTouch: {
    text: 'Pon la melodía en la carpeta Música. Toca sus puntos y luego la carpeta.',
    allow: ['point'],
  },
  moveNoteTouch: {
    text: 'Pon la nota en la carpeta Notas. Toca sus puntos y luego la carpeta.',
    allow: ['point'],
  },
  dragPicture: { text: 'Arrastra la imagen hasta la carpeta Imágenes.' },
  dragTune: { text: 'Arrastra la melodía hasta la carpeta Música.' },
  dragNote: { text: 'Arrastra la nota hasta la carpeta Notas.' },
  openPictures: { text: 'Ahora abre la carpeta Imágenes para verla ahí.' },
  openMusic: { text: 'Ahora abre la carpeta Música para verla ahí.' },
  openNotes: { text: 'Ahora abre la carpeta Notas para verla ahí.' },
  newFolder: { text: 'Crea una carpeta nueva aquí. Haz clic en Nueva carpeta.' },
  newFolderTouch: { text: 'Crea una carpeta nueva aquí. Toca Nueva carpeta.' },
  nameFolder: { text: 'Escribe un nombre para la carpeta nueva y presiona Enter.' },
});
