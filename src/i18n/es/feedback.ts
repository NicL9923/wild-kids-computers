import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../core/strings/shared/feedback.ts';

export const translations = defineTranslations('es', strings, {
  yes: { text: 'Sí.' },
  thatsIt: { text: 'Así es.' },
  youFoundIt: { text: 'Lo encontraste.' },
  thereItGoes: { text: 'Ahí va.' },
  goesSomewhereElse: { text: 'Ese va en otro lugar.' },
  tryAnother: { text: 'Prueba con otro.' },
  lookAgain: { text: 'Mira otra vez.' },
  notThatOne: { text: 'Ese no es. Intenta otra vez.' },
  hereItIs: { text: 'Aquí está.' },
  listenAgain: { text: 'Escucha otra vez.' },
  youDidIt: { text: 'Lo hiciste.' },
  allDone: { text: 'Listo.' },
});
