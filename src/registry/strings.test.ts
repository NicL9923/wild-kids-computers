import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseSync, Visitor } from 'vite';
import { describe, expect, it } from 'vitest';
import { checkCatalogs, formatProblems } from '../core/strings/checkCatalogs.ts';
import { defineStrings } from '../core/strings/defineStrings.ts';
import { allStrings, catalogFromModule, catalogs, spokenStrings } from './strings.ts';

function callsDefineStrings(filePath: string, text: string): boolean {
  const { program } = parseSync(filePath, text);
  let found = false;
  new Visitor({
    CallExpression(node) {
      if (node.callee.type === 'Identifier' && node.callee.name === 'defineStrings') found = true;
    },
  }).visit(program);
  return found;
}

// `npm run check:strings` runs this file. src/core/strings/checkCatalogs.test.ts proves each rule
// fails on a bad fixture; this applies the rules to every catalog in the app.
describe('every string catalog', () => {
  it('finds the shared clip sets', () => {
    const namespaces = new Set(allStrings.map((handle) => handle.namespace));
    for (const shared of ['letter-names', 'letter-sounds', 'numbers', 'colors', 'shapes', 'feedback']) {
      expect(namespaces, shared).toContain(shared);
    }
  });

  it('passes the namespace, content, and allow-list rules', () => {
    const problems = checkCatalogs(catalogs);
    expect(problems, formatProblems(problems)).toEqual([]);
  });

  it('gives every string a unique id', () => {
    const ids = allStrings.map((handle) => handle.id);
    expect(ids.length).toBe(new Set(ids).size);
  });

  it('lists only spoken strings as spoken', () => {
    expect(spokenStrings.length).toBeGreaterThan(0);
    expect(spokenStrings.every((handle) => handle.kind === 'spoken')).toBe(true);
  });

  it('keeps identical spoken display text consistent across catalogs', () => {
    const byText = new Map<string, { id: string; speech: string }[]>();
    for (const handle of spokenStrings) {
      // Letter sounds intentionally speak isolated phonemes (/bə/, /ˈæ/) rather than the letter name.
      if (handle.namespace === 'letter-sounds') continue;
      const key = handle.text.trim().toLowerCase();
      const list = byText.get(key) ?? [];
      list.push({ id: handle.id, speech: handle.speech });
      byText.set(key, list);
    }
    const conflicts: string[] = [];
    for (const [text, list] of byText) {
      const speeches = new Set(list.map((entry) => entry.speech.trim().toLowerCase().replace(/\.$/, '')));
      if (speeches.size > 1) {
        const detail = list.map((entry) => `${entry.id}=${JSON.stringify(entry.speech)}`).join(', ');
        conflicts.push(`"${text}": ${detail}`);
      }
    }
    expect(conflicts).toEqual([]);
  });

  it('discovers every non-test source file that calls defineStrings', () => {
    const root = process.cwd();
    const discovered = new Set(catalogs.map((catalog) => catalog.path));
    const missing = readdirSync(path.join(root, 'src'), { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.(ts|tsx)$/.test(file) && !/\.test\.tsx?$/.test(file))
      .map((file) => path.posix.join('src', file.split(path.sep).join('/')))
      .filter((relative) => relative !== 'src/core/strings/defineStrings.ts')
      .filter((relative) => callsDefineStrings(relative, readFileSync(path.join(root, relative), 'utf8')))
      .filter((relative) => !discovered.has(`/${relative}`));
    expect(missing).toEqual([]);
  });
});

describe('catalogFromModule', () => {
  it('reads the handles of a strings export', () => {
    const strings = defineStrings('demo', { a: { text: 'A' } });
    expect(catalogFromModule('src/demo/strings.ts', { strings }).handles).toEqual([strings.a]);
  });

  it.each([
    ['no strings export', { other: 1 }, /must export the defineStrings result as "strings"/],
    ['a null strings export', { strings: null }, /must export the defineStrings result as "strings"/],
    ['a plain object of text', { strings: { a: 'A' } }, /"strings" must be a defineStrings result, found "A"/],
  ])('rejects a module with %s', (_label, module, reason) => {
    expect(() => catalogFromModule('src/bad/strings.ts', module)).toThrow(reason);
  });
});
