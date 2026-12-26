import type { TranslationSource } from '../core/strings/checkCatalogs.ts';
import type { LocaleOverlayEntry } from '../core/strings/defineStrings.ts';
import { buildOverlay, type TranslationCatalog } from '../core/strings/defineTranslations.ts';

/**
 * Every Latin American Spanish translation catalog, found by file convention under
 * `src/i18n/es/*.ts`. Each module exports its `defineTranslations` result as `translations`.
 *
 * This module is loaded lazily via dynamic `import()` ONLY when Spanish is selected, so English
 * startup never downloads or parses Spanish text.
 */
const modules = import.meta.glob<{ translations: TranslationCatalog }>(['/src/i18n/es/*.ts', '!**/*.test.ts'], {
  eager: true,
});

export const spanishCatalogs: readonly TranslationSource[] = Object.entries(modules)
  .map(([path, module]) => {
    const catalog = module.translations;
    if (typeof catalog !== 'object' || catalog === null || catalog.locale !== 'es') {
      throw new Error(`${path} must export a Spanish defineTranslations result as "translations".`);
    }
    return { path, catalog };
  })
  .toSorted((a, b) => a.path.localeCompare(b.path));

export const spanishOverlay: ReadonlyMap<string, LocaleOverlayEntry> = buildOverlay(
  spanishCatalogs.map((source) => source.catalog),
);

export const spanishNamespaces: ReadonlySet<string> = new Set(
  spanishCatalogs.map((source) => source.catalog.namespace),
);
