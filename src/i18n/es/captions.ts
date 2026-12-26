import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../app/captions/strings.ts';

export const translations = defineTranslations('es', strings, {
  showWords: { text: 'Mostrar las palabras' },
  showWordsAbout: { text: 'Lo que dice la app también aparece abajo en la pantalla.' },
});
