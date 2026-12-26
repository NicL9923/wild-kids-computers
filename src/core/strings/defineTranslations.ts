import type { SpanishContentRuleId } from './contentRules.ts';
import type { LocaleOverlayEntry, SilentHandle, StringHandle } from './defineStrings.ts';
import type { Locale } from './locale.ts';

/** One translated entry for a spoken string. */
interface SpokenTranslationSpec {
  readonly text: string;
  /** What the voice says when it must differ from `text`. */
  readonly speech?: string;
  readonly allow?: readonly SpanishContentRuleId[];
}

/** One translated entry for a silent string. A silent string stays silent and has no speech. */
interface SilentTranslationSpec {
  readonly text: string;
  readonly speech?: never;
  readonly allow?: readonly SpanishContentRuleId[];
}

/**
 * Typed translation map for an English `defineStrings` catalog.
 * Missing keys, extra keys, and `speech` on a silent string are all compile errors.
 */
export type TranslationsFor<S extends Readonly<Record<string, StringHandle>>> = {
  readonly [K in keyof S]: S[K] extends SilentHandle ? SilentTranslationSpec : SpokenTranslationSpec;
};

/** One translated namespace catalog produced by `defineTranslations`. */
export interface TranslationCatalog {
  readonly locale: Exclude<Locale, 'en'>;
  readonly namespace: string;
  readonly entries: readonly LocaleOverlayEntry[];
  readonly englishKeys: readonly string[];
}

/**
 * Declares translations for one English `defineStrings` catalog, keyed by the English handles.
 * Throws on any mismatch that TypeScript cannot catch (such as mixed namespaces or empty text).
 */
export function defineTranslations<const S extends Readonly<Record<string, StringHandle>>>(
  locale: Exclude<Locale, 'en'>,
  english: S,
  specs: TranslationsFor<S>,
): TranslationCatalog {
  const englishEntries = Object.entries(english);
  if (englishEntries.length === 0) {
    throw new Error(`Translation catalog for "${locale}" has no English handles.`);
  }
  const namespaces = [...new Set(englishEntries.map(([, handle]) => handle.namespace))];
  const [namespace] = namespaces;
  if (namespace === undefined || namespaces.length > 1) {
    throw new Error(`Translation catalog for "${locale}" must target one namespace, found: ${namespaces.join(', ')}.`);
  }

  const specKeys = Object.keys(specs);
  const englishKeys = englishEntries.map(([key]) => key);
  const englishKeySet = new Set(englishKeys);
  for (const key of specKeys) {
    if (!englishKeySet.has(key)) {
      throw new Error(`${namespace} (${locale}): extra translation key "${key}".`);
    }
  }

  const entries: LocaleOverlayEntry[] = [];
  for (const [key, handle] of englishEntries) {
    if (!Object.hasOwn(specs, key)) {
      throw new Error(`${handle.id} (${locale}): missing translation.`);
    }
    const spec = specs[key as keyof S];
    if (spec.text.trim() === '') {
      throw new Error(`${handle.id} (${locale}): text is empty.`);
    }
    if (/\{[^}]*\}|\$\{/.test(spec.text)) {
      throw new Error(`${handle.id} (${locale}): translations have no placeholders.`);
    }
    if (handle.kind === 'silent') {
      if (spec.speech !== undefined) {
        throw new Error(`${handle.id} (${locale}): a silent string stays silent and has no speech.`);
      }
      entries.push(
        Object.freeze({
          id: handle.id,
          namespace: handle.namespace,
          key: handle.key,
          kind: 'silent',
          text: spec.text,
          allow: Object.freeze([...(spec.allow ?? [])]),
        }),
      );
    } else {
      if (spec.speech?.trim() === '') {
        throw new Error(`${handle.id} (${locale}): speech is empty. Leave it out to speak the text.`);
      }
      entries.push(
        Object.freeze({
          id: handle.id,
          namespace: handle.namespace,
          key: handle.key,
          kind: 'spoken',
          text: spec.text,
          ...(spec.speech === undefined ? {} : { speech: spec.speech }),
          allow: Object.freeze([...(spec.allow ?? [])]),
        }),
      );
    }
  }

  return Object.freeze({
    locale,
    namespace,
    entries: Object.freeze(entries),
    englishKeys: Object.freeze(englishKeys),
  });
}

/** Builds the id-keyed overlay map from a list of translation catalogs. */
export function buildOverlay(catalogs: readonly TranslationCatalog[]): ReadonlyMap<string, LocaleOverlayEntry> {
  const map = new Map<string, LocaleOverlayEntry>();
  for (const catalog of catalogs) {
    for (const entry of catalog.entries) {
      map.set(entry.id, entry);
    }
  }
  return map;
}
