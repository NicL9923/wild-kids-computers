/**
 * App languages. Latin American Spanish (`es-419`) is stored in the `app` document under the short
 * code `es`. English is the default and stays unchanged when another language is never chosen.
 */
export const LOCALES = ['en', 'es'] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en';

/** BCP 47 language tags for `document.documentElement.lang` and `Intl`. */
export const LOCALE_TAGS: Readonly<Record<Locale, string>> = Object.freeze({
  en: 'en',
  es: 'es-419',
});

/** Each language named in its own language, so a parent can always recognize it. */
export const LOCALE_NAMES: Readonly<Record<Locale, string>> = Object.freeze({
  en: 'English',
  es: 'Español',
});

export function isLocale(value: unknown): value is Locale {
  return value === 'en' || value === 'es';
}

/**
 * Picks the first supported language from the device's language list (for example
 * `navigator.languages`). Falls back to English when none matches.
 */
export function detectPreferredLocale(languages?: readonly string[]): Locale {
  if (languages === undefined) return DEFAULT_LOCALE;
  for (const raw of languages) {
    const base = raw.trim().toLowerCase().split(/[-_]/)[0];
    if (base === 'es') return 'es';
    if (base === 'en') return 'en';
  }
  return DEFAULT_LOCALE;
}

/** Orders the supported languages with `preferred` first. */
export function orderedLocales(preferred: Locale): readonly Locale[] {
  return preferred === 'es' ? ['es', 'en'] : ['en', 'es'];
}
