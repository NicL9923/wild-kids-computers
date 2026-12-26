import type { SpokenHandle } from '../../core/strings/defineStrings.ts';

/**
 * Spoken handles used only when the app is in Spanish. Kept out of `strings.ts` so English
 * builds and `check:voice` stay unchanged.
 */
export const IN_ENGLISH_SPOKEN_ES: SpokenHandle = Object.freeze({
  id: 'i18n.inEnglishSpoken',
  namespace: 'i18n',
  key: 'inEnglishSpoken',
  kind: 'spoken',
  text: 'En inglés',
  speech: 'En inglés',
  nativeLocale: 'es',
  allow: Object.freeze([]),
});

export const FIELD_GUIDE_SPOKEN_ES: SpokenHandle = Object.freeze({
  id: 'i18n.fieldGuideSpoken',
  namespace: 'i18n',
  key: 'fieldGuideSpoken',
  kind: 'spoken',
  text: 'Guía de campo',
  speech: 'Guía de campo',
  nativeLocale: 'es',
  allow: Object.freeze([]),
});
