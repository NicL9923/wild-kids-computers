import { createHash } from 'node:crypto';
import type { StringHandle } from '../src/core/strings/defineStrings.ts';
import type { TranslationCatalog } from '../src/core/strings/defineTranslations.ts';

/**
 * Short hash of the English source text a Spanish line was translated from.
 * Stored in `src/i18n/es/englishHashes.json` and checked only by tests and tools so it never
 * enters the app bundle.
 */
export function englishSourceHash(handle: StringHandle): string {
  const payload = JSON.stringify({
    kind: handle.kind,
    text: handle.text,
    speech: handle.kind === 'spoken' ? (handle.speech ?? null) : null,
  });
  return createHash('sha256').update(payload).digest('hex').slice(0, 12);
}

export interface StaleTranslation {
  readonly id: string;
  readonly expectedHash: string;
  readonly currentHash: string;
  readonly english: string;
  readonly spanish: string;
}

export interface HashCheckResult {
  readonly stale: readonly StaleTranslation[];
  readonly missing: readonly string[];
  readonly orphaned: readonly string[];
}

export function findSpanishHashProblems(
  saved: Readonly<Record<string, string>>,
  spanishCatalogs: readonly TranslationCatalog[],
  englishById: ReadonlyMap<string, StringHandle>,
): HashCheckResult {
  const stale: StaleTranslation[] = [];
  const missing: string[] = [];
  const seen = new Set<string>();

  for (const catalog of spanishCatalogs) {
    for (const entry of catalog.entries) {
      seen.add(entry.id);
      const english = englishById.get(entry.id);
      if (english === undefined) continue;
      const recorded = saved[entry.id];
      if (recorded === undefined) {
        missing.push(entry.id);
        continue;
      }
      const current = englishSourceHash(english);
      if (recorded !== current) {
        stale.push({
          id: entry.id,
          expectedHash: recorded,
          currentHash: current,
          english:
            english.kind === 'spoken' && english.speech !== undefined
              ? `${english.text} (speech: ${english.speech})`
              : english.text,
          spanish: entry.text,
        });
      }
    }
  }

  const orphaned = Object.keys(saved)
    .filter((id) => !seen.has(id))
    .toSorted();

  stale.sort((a, b) => a.id.localeCompare(b.id));
  missing.sort();
  return { stale, missing, orphaned };
}

export function formatHashProblems(result: HashCheckResult): string {
  const lines: string[] = [];
  for (const item of result.stale) {
    lines.push(
      `[stale] ${item.id} (${item.expectedHash} -> ${item.currentHash})\n  EN: ${item.english}\n  ES: ${item.spanish}`,
    );
  }
  for (const id of result.missing) {
    lines.push(`[missing-hash] ${id}`);
  }
  for (const id of result.orphaned) {
    lines.push(`[orphaned-hash] ${id}`);
  }
  return lines.join('\n');
}

/**
 * Returns a new sorted hash map updating ONLY `ids` (and removing any orphaned entries if
 * `pruneOrphaned` is true). Untouched stale entries keep their old hash so they stay flagged.
 */
export function updateSavedHashes(
  saved: Readonly<Record<string, string>>,
  englishById: ReadonlyMap<string, StringHandle>,
  ids: readonly string[],
  spanishIds?: ReadonlySet<string>,
): Record<string, string> {
  const next: Record<string, string> = { ...saved };
  for (const id of ids) {
    const handle = englishById.get(id);
    if (handle === undefined) {
      throw new Error(`Unknown English string id "${id}".`);
    }
    if (spanishIds !== undefined && !spanishIds.has(id)) {
      throw new Error(`String id "${id}" has no Spanish translation yet.`);
    }
    next[id] = englishSourceHash(handle);
  }
  if (spanishIds !== undefined) {
    for (const id of Object.keys(next)) {
      if (!spanishIds.has(id)) delete next[id];
    }
  }
  const sorted: Record<string, string> = {};
  for (const id of Object.keys(next).toSorted()) {
    const value = next[id];
    if (value !== undefined) sorted[id] = value;
  }
  return sorted;
}

/** Parses a saved `englishHashes.json` file safely without unsafe type assertions. */
export function parseHashMap(text: string): Record<string, string> {
  const parsed: unknown = JSON.parse(text);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('englishHashes.json must contain a JSON object.');
  }
  const map: Record<string, string> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (typeof value !== 'string') {
      throw new Error(`englishHashes.json entry "${key}" must be a string.`);
    }
    map[key] = value;
  }
  return map;
}

/** Builds an English id -> handle map from `CatalogSource` objects. */
export function indexEnglishHandles(
  catalogs: readonly { readonly handles: readonly StringHandle[] }[],
): Map<string, StringHandle> {
  const map = new Map<string, StringHandle>();
  for (const source of catalogs) {
    for (const handle of source.handles) {
      map.set(handle.id, handle);
    }
  }
  return map;
}
