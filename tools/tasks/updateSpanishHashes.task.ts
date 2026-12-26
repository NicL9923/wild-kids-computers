import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { spanishCatalogs } from '../../src/registry/spanishBundle.ts';
import { catalogs as englishCatalogs } from '../../src/registry/strings.ts';
import { englishSourceHash, indexEnglishHandles, parseHashMap, updateSavedHashes } from '../spanishHashes.ts';

const HASH_FILE = 'src/i18n/es/englishHashes.json';

function parseList(raw: string | undefined): string[] {
  if (raw === undefined || raw.trim() === '') return [];
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '');
}

/**
 * Updates `src/i18n/es/englishHashes.json` for named lines only.
 * Usage (via Vitest so Vite's glob imports resolve):
 *   WKC_ES_HASH_IDS=ns.key1,ns.key2 npx vitest run tools/tasks/updateSpanishHashes.task.ts
 *   WKC_ES_HASH_NS=ns1,ns2 npx vitest run tools/tasks/updateSpanishHashes.task.ts
 *   WKC_ES_HASH_MISSING=1 npx vitest run tools/tasks/updateSpanishHashes.task.ts
 *   WKC_ES_HASH_ALL=1 npx vitest run tools/tasks/updateSpanishHashes.task.ts
 */
it('updates Spanish source hashes for named lines', () => {
  const idsArg = parseList(process.env['WKC_ES_HASH_IDS']);
  const nsArg = new Set(parseList(process.env['WKC_ES_HASH_NS']));
  const addMissing = process.env['WKC_ES_HASH_MISSING'] === '1';
  const updateAll = process.env['WKC_ES_HASH_ALL'] === '1';

  if (idsArg.length === 0 && nsArg.size === 0 && !addMissing && !updateAll) {
    throw new Error(
      'Specify which lines to update with WKC_ES_HASH_IDS=id1,id2, WKC_ES_HASH_NS=ns1,ns2, WKC_ES_HASH_MISSING=1, or WKC_ES_HASH_ALL=1.',
    );
  }

  const saved: Record<string, string> = existsSync(HASH_FILE) ? parseHashMap(readFileSync(HASH_FILE, 'utf8')) : {};
  const englishById = indexEnglishHandles(englishCatalogs);
  const catalogs = spanishCatalogs.map((s) => s.catalog);
  const spanishIds = new Set(catalogs.flatMap((c) => c.entries.map((e) => e.id)));

  const targetIds = new Set<string>(idsArg);
  if (updateAll) {
    for (const id of spanishIds) targetIds.add(id);
  }
  if (nsArg.size > 0) {
    for (const catalog of catalogs) {
      if (nsArg.has(catalog.namespace)) {
        for (const entry of catalog.entries) targetIds.add(entry.id);
      }
    }
  }
  if (addMissing) {
    for (const id of spanishIds) {
      if (saved[id] === undefined) targetIds.add(id);
    }
  }

  const sortedTargets = [...targetIds].toSorted();
  const next = updateSavedHashes(saved, englishById, sortedTargets, spanishIds);
  writeFileSync(HASH_FILE, `${JSON.stringify(next, null, 2)}\n`);

  let changed = 0;
  for (const id of sortedTargets) {
    const english = englishById.get(id);
    if (english === undefined) continue;
    const before = saved[id];
    const after = englishSourceHash(english);
    if (before !== after) {
      changed++;
      console.log(`  ${before === undefined ? 'add' : 'upd'} ${id}: ${before ?? '-'} -> ${after}`);
    }
  }
  expect(Object.keys(next).length).toBeGreaterThan(0);
  console.log(`Updated ${String(changed)} hash(es) in ${HASH_FILE} (${String(Object.keys(next).length)} total).`);
});
