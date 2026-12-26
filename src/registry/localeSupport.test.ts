import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { namespacesForActivity } from '../app/i18n/LocaleProvider.tsx';
import { resolveActivityLocale } from '../core/strings/localeSupport.ts';
import { allActivityModules } from './activities.ts';
import { spanishNamespaces } from './spanishBundle.ts';

const ROOT = process.cwd();
const IMPORT_SPECIFIER = /(?:import|export)\s+(?!type\b)(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g;

function namespaceInFile(relativePath: string): string | null {
  const full = path.join(ROOT, relativePath);
  if (!existsSync(full)) return null;
  const text = readFileSync(full, 'utf8');
  const match = /defineStrings\(\s*['"]([a-z][a-z0-9-]*)['"]/.exec(text);
  return match?.[1] ?? null;
}

function reachableNamespaces(activityId: string, area: string): Set<string> {
  const dir =
    area === 'toy-desktop'
      ? `src/features/toy-desktop/lessons/${activityId}`
      : `src/features/${area}/activities/${activityId}`;
  const visited = new Set<string>();
  const namespaces = new Set<string>();
  const queue = [`${dir}/activity.ts`];

  while (queue.length > 0) {
    const current = queue.pop();
    if (current === undefined || visited.has(current)) continue;
    visited.add(current);
    const full = path.join(ROOT, current);
    if (!existsSync(full) || !/\.(ts|tsx)$/.test(current)) continue;
    const text = readFileSync(full, 'utf8');
    const ns = namespaceInFile(current);
    if (ns !== null) namespaces.add(ns);
    for (const match of text.matchAll(IMPORT_SPECIFIER)) {
      const specifier = match[1];
      if (specifier === undefined || !specifier.startsWith('.')) continue;
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(current), specifier));
      if (!target.startsWith('src/')) continue;
      queue.push(target);
    }
  }
  return namespaces;
}

describe('localeSupport rule matches static imports', () => {
  it('marks an activity as Spanish only when every reachable string namespace has Spanish', () => {
    const problems: string[] = [];
    for (const { definition } of allActivityModules) {
      const runtimeLocale = resolveActivityLocale('es', namespacesForActivity(definition), spanishNamespaces);
      if (runtimeLocale !== 'es') continue;
      const reachable = reachableNamespaces(definition.id, definition.area);
      for (const ns of reachable) {
        if (!spanishNamespaces.has(ns)) {
          problems.push(`${definition.id}: reachable namespace "${ns}" has no Spanish translation`);
        }
      }
    }
    expect(problems).toEqual([]);
  });
});
