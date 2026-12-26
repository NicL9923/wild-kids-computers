import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../app/i18n/strings.ts';

export const translations = defineTranslations('es', strings, {
  language: { text: 'Idioma' },
  languageAbout: {
    text: 'Se aplica a toda la app. Los lugares que todavía no están en español siguen en inglés.',
  },
  inEnglish: { text: 'En inglés' },
  fieldGuideTitle: { text: 'Guía de campo' },
});
