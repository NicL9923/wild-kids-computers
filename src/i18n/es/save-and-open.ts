import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/toy-desktop/lessons/save-and-open/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Guardar y abrir' },
  goal: { text: 'Guarda un trabajo en el bloc de notas con un nombre, lo cierra y lo vuelve a buscar y abrir.' },
  instruction: { text: 'Guarda tu nota, ciérrala y luego ábrela otra vez.' },
  goalInNotes: { text: 'Guarda esta nota en la carpeta Notas. Ciérrala. Luego ábrela otra vez.' },
  save: { text: 'Guarda tu nota. Haz clic en Archivo y luego en Guardar.' },
  name: { text: 'Escribe un nombre para tu nota y haz clic en Guardar.' },
  nameInNotes: { text: 'Haz clic en la carpeta Notas. Luego escribe un nombre para tu nota y haz clic en Guardar.' },
  close: { text: 'Ahora cierra el bloc de notas. Haz clic en la X.' },
  reopen: { text: 'Vuelve a abrir tu nota. Haz clic en el bloc de notas, luego en Archivo y luego en Abrir.' },
  saveTouch: { text: 'Guarda tu nota. Toca Archivo y luego Guardar.' },
  nameTouch: { text: 'Escribe un nombre para tu nota y toca Guardar.' },
  nameInNotesTouch: { text: 'Toca la carpeta Notas. Luego escribe un nombre para tu nota y toca Guardar.' },
  closeTouch: { text: 'Ahora cierra el bloc de notas. Toca la X.' },
  reopenTouch: { text: 'Vuelve a abrir tu nota. Toca el bloc de notas, luego Archivo y luego Abrir.' },
});
