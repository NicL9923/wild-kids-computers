import type { SpokenHandle } from '../../core/strings/defineStrings.ts';

/**
 * Spoken handles used when the app is in Spanish for standalone labels not stored in
 * `src/i18n/es/`. Each carries its English fallback as `text`/`speech` and its Spanish line in
 * `inline.es`, so `resolveSpoken` checks the Spanish clip and falls back to English through the
 * exact same path as every other string.
 */
export const IN_ENGLISH_SPOKEN_ES: SpokenHandle = Object.freeze({
  id: 'i18n.inEnglishSpoken',
  namespace: 'i18n',
  key: 'inEnglishSpoken',
  kind: 'spoken',
  text: 'In English',
  speech: 'In English',
  inline: Object.freeze({
    es: Object.freeze({ text: 'En inglés', speech: 'En inglés' }),
  }),
  allow: Object.freeze([]),
});

export const FIELD_GUIDE_SPOKEN_ES: SpokenHandle = Object.freeze({
  id: 'i18n.fieldGuideSpoken',
  namespace: 'i18n',
  key: 'fieldGuideSpoken',
  kind: 'spoken',
  text: 'Field guide',
  speech: 'Field guide',
  inline: Object.freeze({
    es: Object.freeze({ text: 'Guía de campo', speech: 'Guía de campo' }),
  }),
  allow: Object.freeze([]),
});
