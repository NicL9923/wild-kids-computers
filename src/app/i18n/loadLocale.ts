import { registerClipUrlResolver } from '../../audio/clipRegistry.ts';
import type { ActivityDefinition, AreaId } from '../../core/activityKit/defineActivity.ts';
import { servesBand, type Band } from '../../core/bands.ts';
import { getLocaleOverlay, setLocaleOverlay } from '../../core/strings/defineStrings.ts';
import type { Locale } from '../../core/strings/locale.ts';
import { activityRequiredNamespaces, areaHasLocale } from '../../core/strings/localeSupport.ts';

let esPromise: Promise<ReadonlySet<string>> | null = null;
let esNamespaces: ReadonlySet<string> = new Set();
let esActivities: readonly ActivityDefinition[] = [];

/** Namespaces known to be translated in `locale`, without triggering a load. */
export function getLoadedNamespaces(locale: Locale): ReadonlySet<string> {
  if (locale !== 'es' || getLocaleOverlay('es') === undefined) return new Set();
  return esNamespaces;
}

/** Namespaces required for an activity's own strings (derived from its definition). */
export function namespacesForActivity(definition: ActivityDefinition): readonly string[] {
  return activityRequiredNamespaces({
    area: definition.area,
    inputs: definition.inputs,
    titleNamespace: definition.title.namespace,
    goalNamespace: definition.goal.namespace,
    instructionNamespace: definition.instruction.namespace,
    finishNamespace: definition.finishLine?.namespace ?? `finish-${definition.area}`,
  });
}

const STANDALONE_PLACE_NAMESPACES: Readonly<Record<string, readonly string[]>> = {
  'paint-studio': ['paint-studio'],
  'field-guide': ['field-guide'],
};

/**
 * Effective locale for a home map place for the active band, using the activity definitions
 * loaded lazily with the Spanish bundle so English startup never imports the activity registry.
 */
export function resolvePlaceLocaleFromCache(
  place: AreaId | 'paint-studio' | 'field-guide',
  band: Band,
  appLocale: Locale,
  translatedNamespaces: ReadonlySet<string>,
): Locale {
  if (appLocale === 'en') return 'en';
  const standalone = STANDALONE_PLACE_NAMESPACES[place] ?? null;
  if (standalone !== null) {
    return areaHasLocale(appLocale, standalone, [], translatedNamespaces) ? appLocale : 'en';
  }
  const activities = esActivities
    .filter((def) => def.area === place && servesBand(def.bands, band))
    .map((def) => namespacesForActivity(def));
  return areaHasLocale(appLocale, null, activities, translatedNamespaces) ? appLocale : 'en';
}

/**
 * Lazily loads the translation overlay, voice clip list, and activity definitions for Spanish.
 * English resolves immediately and never imports any Spanish or activity registry chunk.
 */
export function ensureLocaleLoaded(locale: Locale): Promise<ReadonlySet<string>> {
  if (locale === 'en') return Promise.resolve(new Set());
  if (esPromise !== null && getLocaleOverlay('es') !== undefined) return esPromise;
  esPromise = Promise.all([
    import('../../registry/spanishBundle.ts'),
    import('../../registry/voiceClipsEs.ts'),
    import('../../registry/activities.ts'),
  ]).then(([bundle, clips, activities]) => {
    setLocaleOverlay('es', bundle.spanishOverlay);
    esNamespaces = bundle.spanishNamespaces;
    esActivities = activities.allActivityModules.map((m) => m.definition);
    registerClipUrlResolver('es', clips.voiceClipUrlEs);
    return esNamespaces;
  });
  return esPromise;
}
