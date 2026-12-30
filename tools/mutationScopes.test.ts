import { globSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MUTATION_SCOPES } from './mutationScopes.ts';

const repoRoot = path.resolve(import.meta.dirname, '..');

function resolvePatterns(patterns: readonly string[]): string[] {
  const matched = new Set<string>();
  for (const raw of patterns) {
    const exclude = raw.startsWith('!');
    const pattern = exclude ? raw.slice(1) : raw;
    for (const file of globSync(pattern, { cwd: repoRoot })) {
      if (!statSync(path.join(repoRoot, file)).isFile()) continue;
      if (exclude) matched.delete(file);
      else matched.add(file);
    }
  }
  return [...matched].toSorted();
}

describe('mutation scopes', () => {
  const entries = Object.entries(MUTATION_SCOPES).map(([name, scope]) => ({
    name,
    passingScore: scope.passingScore,
    files: resolvePatterns(scope.mutate),
  }));

  it('matches at least one file and keeps a valid passing score per scope', () => {
    for (const entry of entries) {
      expect(entry.files.length, entry.name).toBeGreaterThan(0);
      expect(entry.passingScore, entry.name).toBeGreaterThan(0);
      expect(entry.passingScore, entry.name).toBeLessThanOrEqual(100);
    }
  });

  it('assigns every matched file to exactly one scope and excludes tests', () => {
    const owner = new Map<string, string>();
    const duplicates: string[] = [];
    const testFiles: string[] = [];
    for (const entry of entries) {
      for (const file of entry.files) {
        if (file.endsWith('.test.ts') || file.includes('/testing/')) testFiles.push(`${entry.name}: ${file}`);
        const prev = owner.get(file);
        if (prev !== undefined) duplicates.push(`${file} (${prev}, ${entry.name})`);
        else owner.set(file, entry.name);
      }
    }
    expect(duplicates).toEqual([]);
    expect(testFiles).toEqual([]);
  });

  it('covers every activity and toy desktop lesson level generator', () => {
    const expected = resolvePatterns([
      'src/features/*/activities/*/level.ts',
      'src/features/toy-desktop/lessons/*/level.ts',
    ]);
    const covered = new Set(entries.flatMap((entry) => entry.files));
    expect(expected.filter((file) => !covered.has(file))).toEqual([]);
  });
});
