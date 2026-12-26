import type { Locale } from './locale.ts';

/**
 * Pure rules for deciding whether an area or activity has full translation support in a locale.
 * Support is derived from the namespaces that exist in the loaded translation bundle, never from
 * a hand-kept list. `src/registry/localeSupport.test.ts` checks that every activity deemed
 * supported has translations for every string namespace reachable from its source files.
 */

const SHELL_ACTIVITY_NAMESPACES = ['activity-shell', 'screen-controls', 'feedback'] as const;

/** Returns true when every required namespace is present in `translatedNamespaces`. */
function hasAllNamespaces(requiredNamespaces: readonly string[], translatedNamespaces: ReadonlySet<string>): boolean {
  return requiredNamespaces.every((ns) => translatedNamespaces.has(ns));
}

/**
 * Effective locale for an activity. An activity runs in `appLocale` only when every namespace it
 * can show or say has translations in `appLocale`; otherwise it runs completely in English.
 */
export function resolveActivityLocale(
  appLocale: Locale,
  requiredNamespaces: readonly string[],
  translatedNamespaces: ReadonlySet<string>,
): Locale {
  if (appLocale === 'en') return 'en';
  return hasAllNamespaces(requiredNamespaces, translatedNamespaces) ? appLocale : 'en';
}

/**
 * Builds the runtime list of namespaces an activity requires beyond its own definition handles.
 * `localeSupport.test.ts` statically walks imports to confirm nothing is missed.
 */
export function activityRequiredNamespaces(input: {
  readonly area: string;
  readonly inputs: readonly string[];
  readonly titleNamespace: string;
  readonly goalNamespace: string;
  readonly instructionNamespace: string;
  readonly finishNamespace?: string;
}): string[] {
  const set = new Set<string>([
    ...SHELL_ACTIVITY_NAMESPACES,
    input.titleNamespace,
    input.goalNamespace,
    input.instructionNamespace,
  ]);
  if (input.finishNamespace !== undefined) set.add(input.finishNamespace);
  if (input.area === 'computer-skills' && input.inputs.includes('keyboard')) {
    set.add('screen-keys');
  }
  return [...set];
}

/**
 * True when an area has full translation for a standalone screen (paint studio, field guide)
 * or at least one fully translated activity in the current band.
 */
export function areaHasLocale(
  appLocale: Locale,
  standaloneNamespaces: readonly string[] | null,
  activitiesInBand: readonly (readonly string[])[],
  translatedNamespaces: ReadonlySet<string>,
): boolean {
  if (appLocale === 'en') return true;
  if (standaloneNamespaces !== null) {
    return hasAllNamespaces(standaloneNamespaces, translatedNamespaces);
  }
  return activitiesInBand.some((namespaces) => hasAllNamespaces(namespaces, translatedNamespaces));
}
