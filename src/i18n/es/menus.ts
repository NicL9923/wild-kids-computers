import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/toy-desktop/lessons/menus/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Menús' },
  goal: { text: 'Abre un menú en la barra de menús y elige la opción que escucha.' },
  instruction: { text: 'Busca en un menú la opción que escuchas y haz clic en ella.' },
  instructionTouch: { text: 'Busca en un menú la opción que escuchas y tócala.' },
  inFileMenu: { text: 'Abre el menú Archivo y elige' },
  inEditMenu: { text: 'Abre el menú Editar y elige' },
  nowInFileMenu: { text: 'Ahora abre el menú Archivo y elige' },
  nowInEditMenu: { text: 'Ahora abre el menú Editar y elige' },
  findCommand: { text: 'Busca esto en un menú y haz clic:' },
  findCommandTouch: { text: 'Busca esto en un menú y tócalo:' },
  nowFind: { text: 'Ahora busca esto en un menú:' },
  otherCommand: { text: 'Eso hizo otra cosa. Busca el nombre que escuchaste.' },
  useMenu: { text: 'Busca esa opción en el menú de arriba.' },
});
