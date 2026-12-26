import { defineStrings } from '../../core/strings/defineStrings.ts';

/**
 * Language picker labels and the English-only mark. Every entry is silent in English so adding
 * Spanish does not change the English voice clip set; Spanish supplies spoken clips for the
 * "En inglés" mark and the home map Field guide button separately.
 */
export const strings = defineStrings('i18n', {
  language: { text: 'Language', silent: 'parent' },
  languageAbout: {
    text: 'Applies to the whole app. Places that are not yet in Spanish stay in English.',
    silent: 'parent',
  },
  inEnglish: { text: 'In English', silent: 'decorative' },
  fieldGuideTitle: { text: 'Field guide', silent: 'decorative' },
});
