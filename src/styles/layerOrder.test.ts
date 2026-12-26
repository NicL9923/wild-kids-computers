import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

function layerStatement(css: string): string[] {
  const match = /@layer\s+([\w\s,-]+);/.exec(css);
  return match?.[1]?.split(',').map((name) => name.trim()) ?? [];
}

function cssFiles(dir: string): string[] {
  const entries = readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...cssFiles(full));
    else if (entry.name.endsWith('.css')) files.push(full);
  }
  return files;
}

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

interface StyleRule {
  selector: string;
  body: string;
}

function extractRules(block: string): StyleRule[] {
  const rules: StyleRule[] = [];
  let cursor = 0;
  while (cursor < block.length) {
    const open = block.indexOf('{', cursor);
    if (open === -1) break;
    const header = block.slice(cursor, open).trim();
    let depth = 1;
    let close = open + 1;
    while (close < block.length && depth > 0) {
      if (block[close] === '{') depth += 1;
      else if (block[close] === '}') depth -= 1;
      close += 1;
    }
    const content = block.slice(open + 1, close - 1);
    if (header.startsWith('@')) {
      rules.push(...extractRules(content));
    } else if (header !== '') {
      rules.push({ selector: header, body: content });
    }
    cursor = close;
  }
  return rules;
}

function componentRules(css: string): StyleRule[] {
  const clean = stripComments(css);
  const rules: StyleRule[] = [];
  const layerPattern = /@layer\s+components\s*\{/g;
  let match: RegExpExecArray | null;
  while ((match = layerPattern.exec(clean)) !== null) {
    const start = match.index + match[0].length;
    let depth = 1;
    let end = start;
    while (end < clean.length && depth > 0) {
      if (clean[end] === '{') depth += 1;
      else if (clean[end] === '}') depth -= 1;
      end += 1;
    }
    rules.push(...extractRules(clean.slice(start, end - 1)));
  }
  return rules;
}

function splitSelectors(selectorList: string): string[] {
  const parts: string[] = [];
  let current = '';
  let parenDepth = 0;
  for (const ch of selectorList) {
    if (ch === '(') parenDepth += 1;
    else if (ch === ')') parenDepth -= 1;
    if (ch === ',' && parenDepth === 0) {
      parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim() !== '') parts.push(current.trim());
  return parts;
}

function selectorBase(selector: string): string {
  const match = /^[.#]?[\w-]+/.exec(selector);
  return match?.[0] ?? selector;
}

const OUTLINE_DECL = /(?:^|[;\s])outline(?:-style|-width|-color)?\s*:/;

/**
 * Existing @layer components selectors that intentionally style outline without a sibling
 * :focus-visible rule. Non-focus component states (like selected tiles) must use box-shadow or
 * border instead so @layer base's :focus-visible ring stays visible.
 */
const ALLOWED_COMPONENT_OUTLINES = new Map<string, ReadonlySet<string>>([
  // Programmatically focused route headings (tabIndex={-1}).
  ['app/shell/shell.css', new Set(['.wk-setup-heading:focus'])],
  ['app/parent-corner/parentCorner.css', new Set(['.wk-parent-title:focus'])],
  ['features/robot-painter/screen/robotPainter.css', new Set(['.rp-choices:focus'])],
  // A hint around a row of keys. The row itself never takes focus; its keys do.
  ['features/computer-skills/shared/screenKeyboard.css', new Set(['.screen-keys-row[data-row-hint]'])],
  // The window or the copy in hand, not the title, file, or grip, shows the lift of a carried item on the toy desktop.
  [
    'features/toy-desktop/desktop/toyDesktop.css',
    new Set([
      ".td-title[data-carried='true']",
      ".td-item[data-carried='true']",
      ".td-item-open[data-carried='true']",
      ".td-item-grip[data-carried='true']",
    ]),
  ],
  // Transient drag/carry feedback rendered only while carrying an item.
  [
    'activityShell/activityShell.css',
    new Set([
      "[data-carry-item][data-carried='true']",
      "[data-carry-target][data-carry-valid='true']",
      "[data-carry-target][data-carry-over='true']",
    ]),
  ],
  // Transient one-button play scan highlight so the lit choice is unmistakable without color alone.
  [
    'app/one-button/oneButton.css',
    new Set([":root [data-scan-current='true']", ":root[data-contrast='high'] [data-scan-current='true']"]),
  ],
]);

/** The text of `css` outside every `@layer name { ... }` block, without comments and `@keyframes`. */
function unlayeredRules(css: string): StyleRule[] {
  let rest = stripComments(css);
  const block = /@(?:layer|keyframes)\s+[\w-]+\s*\{/;
  for (let match = block.exec(rest); match !== null; match = block.exec(rest)) {
    let depth = 1;
    let end = match.index + match[0].length;
    while (end < rest.length && depth > 0) {
      if (rest[end] === '{') depth += 1;
      else if (rest[end] === '}') depth -= 1;
      end += 1;
    }
    rest = rest.slice(0, match.index) + rest.slice(end);
  }
  return extractRules(rest);
}

/** Every stylesheet a module imports, directly or through the modules it imports. */
function stylesheetsOf(entry: string, seen = new Set<string>(), sheets = new Set<string>()): Set<string> {
  if (seen.has(entry)) return sheets;
  seen.add(entry);
  const source = readFileSync(entry, 'utf8');
  // Type-only imports are erased from the build, so they carry no stylesheet. A path with a
  // placeholder such as <Name> is an example in a message, not an import.
  const specifiers = source.matchAll(
    /(?:^|\n)\s*(?:import|export)(?!\s+type\b)[^'";]*?['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"<]+)['"]/g,
  );
  for (const match of specifiers) {
    const target = resolve(dirname(entry), match[1] ?? match[2] ?? '');
    if (target.endsWith('.css')) sheets.add(target);
    else if (/\.tsx?$/.test(target)) stylesheetsOf(target, seen, sheets);
  }
  return sheets;
}

/** Each stylesheet with the activities whose component loads it. */
function activityStylesheets(srcDir: string): Map<string, string[]> {
  const users = new Map<string, string[]>();
  const definitions = readdirSync(srcDir, { recursive: true, encoding: 'utf8' })
    .map((file) => file.replace(/\\/g, '/'))
    .filter((file) => file.startsWith('features/') && file.endsWith('/activity.ts'));
  for (const definition of definitions) {
    const path = join(srcDir, definition);
    const load = /load:\s*\(\)\s*=>\s*import\(\s*['"]([^'"]+)['"]/.exec(readFileSync(path, 'utf8'))?.[1];
    if (load === undefined) throw new Error(`${definition} has no load: () => import(...)`);
    for (const sheet of stylesheetsOf(resolve(dirname(path), load))) {
      users.set(sheet, [...(users.get(sheet) ?? []), definition]);
    }
  }
  return users;
}

describe('stylesheets several activities share', () => {
  // The build links the stylesheets in the order it happens to find them, and the order stays for
  // the whole session. An unlayered shared sheet linked after an activity's own sheet beat it:
  // Times tables showed no pictures when it was the first math activity opened.
  it('sit wholly in @layer components, so an activity always overrides them', () => {
    const srcDir = fileURLToPath(new URL('../', import.meta.url));
    const shared = [...activityStylesheets(srcDir)].filter(([, activities]) => activities.length > 1);
    const names = shared.map(([sheet]) => relative(srcDir, sheet).replace(/\\/g, '/'));
    // A walk that found nothing would pass for the wrong reason.
    expect(names).toContain('features/early-learning/math/math.css');
    expect(names).toContain('features/toy-desktop/desktop/toyDesktop.css');

    const unlayered = shared.flatMap(([sheet]) =>
      unlayeredRules(readFileSync(sheet, 'utf8')).map(
        (rule) => `${relative(srcDir, sheet).replace(/\\/g, '/')}: ${rule.selector.replaceAll(/\s+/g, ' ')}`,
      ),
    );
    expect(unlayered).toEqual([]);
  });
});

describe('cascade layer order', () => {
  // A CSS chunk linked before the Tailwind entry would otherwise declare its layer first and lose
  // to Tailwind's base reset. Seen on the first launch screens before this statement existed.
  it('is declared in index.html, before any stylesheet, in the order Tailwind uses', () => {
    const html = read('../../index.html');
    const declared = layerStatement(html);
    const tailwind = layerStatement(read('../../node_modules/tailwindcss/index.css'));
    expect(tailwind.length).toBeGreaterThan(2);
    expect(declared.filter((name) => tailwind.includes(name))).toEqual(tailwind);
    expect(html.indexOf('@layer')).toBeLessThan(html.search(/<link|<script/));
  });

  it('keeps @layer components from shadowing the global :focus-visible outline', () => {
    const srcDir = fileURLToPath(new URL('../', import.meta.url));
    const violations: string[] = [];

    for (const file of cssFiles(srcDir)) {
      const relativePath = relative(srcDir, file).replace(/\\/g, '/');
      const rules = componentRules(readFileSync(file, 'utf8'));
      if (rules.length === 0) continue;

      const focusVisibleBases = new Set<string>();
      for (const rule of rules) {
        if (!OUTLINE_DECL.test(rule.body)) continue;
        for (const selector of splitSelectors(rule.selector)) {
          if (selector.includes(':focus-visible')) focusVisibleBases.add(selectorBase(selector));
        }
      }

      const allowed = ALLOWED_COMPONENT_OUTLINES.get(relativePath);
      for (const rule of rules) {
        if (!OUTLINE_DECL.test(rule.body)) continue;
        for (const selector of splitSelectors(rule.selector)) {
          if (selector.includes(':focus-visible')) continue;
          if (allowed?.has(selector)) continue;
          if (focusVisibleBases.has(selectorBase(selector))) continue;
          violations.push(`${relativePath}: ${selector}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
