import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { type ESTree, parseSync, Visitor } from 'vite';

/**
 * Repository rules that Oxlint cannot express. tools/sourceRules.test.ts runs them over the
 * real source tree. Oxlint enforces the rest; see .oxlintrc.json.
 */

export interface SourceFile {
  /** Path relative to the repository root, with forward slashes. */
  path: string;
  text: string;
}

export interface Finding {
  path: string;
  detail: string;
}

function staticTemplateValue(node: ESTree.TemplateLiteral): string | null {
  if (node.expressions.length > 0) return null;
  const quasi = node.quasis[0];
  return quasi?.value.cooked ?? quasi?.value.raw ?? null;
}

export function importSpecifiers(text: string, filePath = 'source.tsx'): string[] {
  const { program } = parseSync(filePath, text);
  const specifiers: string[] = [];
  new Visitor({
    ImportDeclaration(node) {
      specifiers.push(node.source.value);
    },
    ExportNamedDeclaration(node) {
      if (node.source !== null && node.source !== undefined) specifiers.push(node.source.value);
    },
    ExportAllDeclaration(node) {
      specifiers.push(node.source.value);
    },
    ImportExpression(node) {
      if (node.source.type === 'Literal' && typeof node.source.value === 'string') {
        specifiers.push(node.source.value);
      } else if (node.source.type === 'TemplateLiteral') {
        const value = staticTemplateValue(node.source);
        if (value !== null) specifiers.push(value);
      }
    },
  }).visit(program);
  return specifiers;
}

/**
 * src/core imports nothing from src/ outside src/core. Oxlint denies react, react-dom, and
 * electron there. This catches relative and root-absolute paths that leave src/core, which a
 * fixed import pattern cannot, because the number of ../ segments depends on the file's depth.
 */
export function findCoreImportEscapes(files: readonly SourceFile[]): Finding[] {
  const findings: Finding[] = [];
  for (const file of files) {
    if (!file.path.startsWith('src/core/')) continue;
    for (const specifier of importSpecifiers(file.text, file.path)) {
      if (specifier.startsWith('/')) {
        findings.push({ path: file.path, detail: `root-absolute import "${specifier}"` });
        continue;
      }
      if (!specifier.startsWith('.')) continue;
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(file.path), specifier));
      if (!target.startsWith('src/core/')) {
        findings.push({ path: file.path, detail: `import "${specifier}" resolves to ${target}` });
      }
    }
  }
  return findings;
}

// Attributes whose text a person reads or hears. Oxlint's react/jsx-no-literals covers text
// children and string expressions. It cannot single out these attributes without also banning
// className strings, so this scan covers them.
const USER_FACING_ATTRIBUTES = new Set([
  'aria-label',
  'aria-description',
  'aria-roledescription',
  'aria-valuetext',
  'aria-placeholder',
  'alt',
  'title',
  'placeholder',
  'label',
]);

function collectAttributeLiterals(
  node: ESTree.Node,
  text: string,
  attribute: string,
  filePath: string,
  findings: Finding[],
): void {
  // oxlint-disable-next-line typescript/switch-exhaustiveness-check -- only nodes that can carry a literal matter, out of every syntax node
  switch (node.type) {
    case 'Literal': {
      if (typeof node.value === 'string' && node.value.trim() !== '') {
        findings.push({
          path: filePath,
          detail: `${attribute} is a string literal: ${text.slice(node.start, node.end)}`,
        });
      }
      return;
    }
    case 'TemplateLiteral': {
      const staticText = node.quasis.map((q) => q.value.cooked ?? q.value.raw).join('');
      if (staticText.trim() !== '') {
        findings.push({
          path: filePath,
          detail: `${attribute} is a template literal: ${text.slice(node.start, node.end)}`,
        });
        return;
      }
      for (const expression of node.expressions) {
        collectAttributeLiterals(expression, text, attribute, filePath, findings);
      }
      return;
    }
    case 'JSXExpressionContainer':
    case 'ParenthesizedExpression':
    case 'TSAsExpression':
    case 'TSSatisfiesExpression':
    case 'TSNonNullExpression':
    case 'TSTypeAssertion':
    case 'ChainExpression': {
      collectAttributeLiterals(node.expression, text, attribute, filePath, findings);
      return;
    }
    case 'ConditionalExpression': {
      collectAttributeLiterals(node.consequent, text, attribute, filePath, findings);
      collectAttributeLiterals(node.alternate, text, attribute, filePath, findings);
      return;
    }
    case 'LogicalExpression': {
      collectAttributeLiterals(node.left, text, attribute, filePath, findings);
      collectAttributeLiterals(node.right, text, attribute, filePath, findings);
      return;
    }
    case 'BinaryExpression': {
      if (node.operator === '+') {
        collectAttributeLiterals(node.left, text, attribute, filePath, findings);
        collectAttributeLiterals(node.right, text, attribute, filePath, findings);
      }
      return;
    }
    case 'CallExpression': {
      for (const argument of node.arguments) {
        if (argument.type !== 'SpreadElement') {
          collectAttributeLiterals(argument, text, attribute, filePath, findings);
        }
      }
      return;
    }
    case 'SequenceExpression': {
      const last = node.expressions.at(-1);
      if (last !== undefined) collectAttributeLiterals(last, text, attribute, filePath, findings);
      return;
    }
    default:
      return;
  }
}

/** User-facing JSX attributes set to a non-empty string or template literal in non-test .tsx files. */
export function findJsxAttributeLiterals(files: readonly SourceFile[]): Finding[] {
  const findings: Finding[] = [];
  for (const file of files) {
    if (!file.path.endsWith('.tsx') || file.path.endsWith('.test.tsx')) continue;
    const { program } = parseSync(file.path, file.text);
    new Visitor({
      JSXAttribute(node) {
        if (node.name.type !== 'JSXIdentifier' || !USER_FACING_ATTRIBUTES.has(node.name.name)) return;
        if (node.value === null) return;
        collectAttributeLiterals(node.value, file.text, node.name.name, file.path, findings);
      },
    }).visit(program);
  }
  return findings;
}

// Handlers that run because something is merely pointed at or focused. Their speech is a label:
// speakLabel stays quiet while an instruction or feedback plays, and speak would cut it off. A
// pointer move is not here: it can be the child's own action, such as walking a maze.
const HOVER_HANDLERS = new Set(['onPointerEnter', 'onPointerOver', 'onMouseEnter', 'onMouseOver', 'onFocus']);
const CUTTING_SPEECH = new Set(['speak', 'speakSequence']);

type AstNode = Readonly<Record<string, unknown>> & { readonly type: string; readonly start: number };

function isAstNode(value: unknown): value is AstNode {
  return typeof value === 'object' && value !== null && 'type' in value && typeof value.type === 'string';
}

/** The nodes directly under `node`, leaving out names that are not references: `a.name`, `{ name: }`. */
function childNodes(node: AstNode): AstNode[] {
  return Object.entries(node).flatMap(([key, value]) => {
    if (node['computed'] !== true) {
      if (node.type === 'MemberExpression' && key === 'property') return [];
      if (node.type === 'Property' && key === 'key') return [];
    }
    return (Array.isArray(value) ? value : [value]).filter(isAstNode);
  });
}

function calledName(callee: unknown): string | null {
  if (!isAstNode(callee)) return null;
  const name = callee.type === 'MemberExpression' ? callee['property'] : callee;
  return isAstNode(name) && typeof name['name'] === 'string' ? name['name'] : null;
}

/**
 * Hover and focus handlers that call `speak` or `speakSequence`, directly or through a function
 * declared in the same file. They must call `speakLabel`.
 */
export function findHoverSpeech(files: readonly SourceFile[]): Finding[] {
  const findings: Finding[] = [];
  for (const file of files) {
    if (/\.test\.tsx?$/.test(file.path)) continue;
    const { program } = parseSync(file.path, file.text);
    const declared = new Map<string, unknown[]>();
    const declare = (id: unknown, value: unknown) => {
      if (!isAstNode(id) || typeof id['name'] !== 'string') return;
      declared.set(id['name'], [...(declared.get(id['name']) ?? []), value]);
    };
    const handlers: { name: string; value: unknown }[] = [];
    new Visitor({
      VariableDeclarator(node) {
        declare(node.id, node.init);
      },
      FunctionDeclaration(node) {
        declare(node.id, node.body);
      },
      JSXAttribute(node) {
        if (node.name.type === 'JSXIdentifier' && HOVER_HANDLERS.has(node.name.name)) {
          handlers.push({ name: node.name.name, value: node.value });
        }
      },
      Property(node) {
        if (node.key.type === 'Identifier' && HOVER_HANDLERS.has(node.key.name)) {
          handlers.push({ name: node.key.name, value: node.value });
        }
      },
    }).visit(program);

    for (const handler of handlers) {
      const seen = new Set<unknown>();
      const queue = [handler.value];
      for (let node = queue.pop(); node !== undefined; node = queue.pop()) {
        if (!isAstNode(node) || seen.has(node)) continue;
        seen.add(node);
        const called = node.type === 'CallExpression' ? calledName(node['callee']) : null;
        if (called !== null && CUTTING_SPEECH.has(called)) {
          findings.push({
            path: file.path,
            detail: `${handler.name} calls ${called}, which cuts off instructions: use speakLabel`,
          });
          break;
        }
        if (node.type === 'Identifier' && typeof node['name'] === 'string') {
          queue.push(...(declared.get(node['name']) ?? []));
        }
        queue.push(...childNodes(node));
      }
    }
  }
  return findings;
}

const ROUTE_OWNER_PATTERN = /^src\/(?:.*\/)?paths\.ts$/;

/** True when a file matches the route-owner convention (`src/**\/paths.ts`). */
export function isRouteOwner(filePath: string): boolean {
  return ROUTE_OWNER_PATTERN.test(filePath);
}

// A string or template literal that starts with a path, with or without the hash router's "#".
const PATH_LITERAL = /(["'`])#?(\/[a-z][\w-]*)(?=[/?$"'`])/g;

function withoutComments(text: string): string {
  return text.replaceAll(/\/\*[\s\S]*?\*\//g, '').replaceAll(/(^|[^:])\/\/.*$/gm, '$1');
}

/**
 * Route literals outside their owner. The first segment of each path an owner declares, such as
 * "/paint" or "/area", is a route root. Any other non-test file whose literal starts with a root
 * repeats a path that the owner may change. Test files are skipped only under src/: end-to-end
 * tests import the constants too.
 */
export function findRouteLiterals(files: readonly SourceFile[]): Finding[] {
  const owners = files.filter((file) => isRouteOwner(file.path));
  const roots = new Set(owners.flatMap((file) => [...file.text.matchAll(PATH_LITERAL)].map((m) => m[2] ?? '')));
  const findings: Finding[] = [];
  for (const file of files) {
    if (isRouteOwner(file.path)) continue;
    if (file.path.startsWith('src/') && /\.test\.tsx?$/.test(file.path)) continue;
    for (const match of withoutComments(file.text).matchAll(PATH_LITERAL)) {
      if (roots.has(match[2] ?? '')) {
        findings.push({ path: file.path, detail: `route literal starting ${match[0]}: import the owner's constant` });
      }
    }
  }
  return findings;
}

/**
 * A plain `<h1>` takes no focus on arrival, so a keyboard or screen reader would start on the
 * page. Screens use ScreenHeading, which is the only place the element is written.
 */
export function findRawHeadings(files: readonly SourceFile[]): Finding[] {
  return files
    .filter((file) => !file.path.endsWith('src/components/ui/ScreenHeading.tsx') && !/\.test\.tsx?$/.test(file.path))
    .flatMap((file) =>
      [...withoutComments(file.text).matchAll(/<h1[\s>]/g)].map(() => ({
        path: file.path,
        detail: '<h1>: use ScreenHeading from src/components/ui/ScreenHeading.tsx',
      })),
    );
}

/** The text of a template literal's part, as the parser gives it. */
const cookedText = (value: unknown): string =>
  typeof value === 'object' && value !== null && 'cooked' in value && typeof value.cooked === 'string'
    ? value.cooked
    : '';

/**
 * Full-screen heights that ignore the caption strip. A screen sized to the window would sit under
 * the captions, so stylesheets use --wk-screen-height, which tokens.css alone works out.
 */
export function findViewportHeights(files: readonly SourceFile[]): Finding[] {
  return files
    .filter((file) => !file.path.endsWith('src/styles/tokens.css'))
    .flatMap((file) =>
      [...withoutComments(file.text).matchAll(/\b100[dsl]?vh\b/g)].map((match) => ({
        path: file.path,
        detail: `${match[0]} goes under the captions: use var(--wk-screen-height)`,
      })),
    );
}

/**
 * Custom properties a stylesheet reads that nothing sets. The browser drops such a line without a
 * word, so a wrong token name looks like a small spacing bug. A property may be set in any
 * stylesheet, or by name in a component. A read with a fallback is allowed.
 */
export function findUnknownProperties(files: readonly SourceFile[]): Finding[] {
  const known = new Set<string>();
  for (const file of files) {
    const set = file.path.endsWith('.css') ? /(--[\w-]+)\s*:/g : /['"`](--[\w-]+)['"`]/g;
    for (const [, name] of withoutComments(file.text).matchAll(set)) if (name !== undefined) known.add(name);
  }
  return files
    .filter((file) => file.path.endsWith('.css'))
    .flatMap((file) =>
      [...withoutComments(file.text).matchAll(/var\(\s*(--[\w-]+)\s*\)/g)]
        .filter(([, name]) => name !== undefined && !known.has(name))
        .map(([, name]) => ({ path: file.path, detail: `${String(name)} is not set anywhere` })),
    );
}

function classNamesIn(file: SourceFile): Set<string> {
  const names = new Set<string>();
  const add = (text: string) => {
    for (const name of text.split(/\s+/)) if (name !== '') names.add(name);
  };
  const { program } = parseSync(file.path, file.text);
  new Visitor({
    JSXAttribute(node) {
      if (node.name.type !== 'JSXIdentifier' || node.name.name !== 'className' || node.value === null) return;
      const queue: AstNode[] = isAstNode(node.value) ? [node.value] : [];
      for (let next = queue.pop(); next !== undefined; next = queue.pop()) {
        if (next.type === 'Literal' && typeof next['value'] === 'string') add(next['value']);
        if (next.type === 'TemplateElement') add(cookedText(next['value']));
        queue.push(...childNodes(next));
      }
    },
  }).visit(program);
  return names;
}

/**
 * Class names an activity uses whose stylesheet it never imports. Each activity loads on its own,
 * so such a screen is unstyled whenever it is the first a child opens: it only looks right after
 * some other activity has happened to load the sheet.
 */
export function findUnimportedSheets(files: readonly SourceFile[]): Finding[] {
  const byPath = new Map(files.map((file) => [file.path, file]));
  /** The files one file imports by relative path. */
  const importsOf = (file: SourceFile) =>
    importSpecifiers(file.text, file.path)
      .filter((specifier) => specifier.startsWith('.'))
      .map((specifier) => path.posix.join(path.posix.dirname(file.path), specifier));
  // Activities share most of what they import, so each file is parsed once.
  const parsed = new Map<string, { imports: string[]; classNames: Set<string> }>();
  const parse = (file: SourceFile) => {
    let entry = parsed.get(file.path);
    if (entry === undefined) {
      entry = { imports: importsOf(file), classNames: classNamesIn(file) };
      parsed.set(file.path, entry);
    }
    return entry;
  };

  const definedBy = new Map<string, string[]>();
  for (const file of files) {
    if (!file.path.endsWith('.css')) continue;
    const selectors = withoutComments(file.text).matchAll(/(?<=^|[{};])[^{};]+(?=\{)/g);
    for (const [selector] of selectors) {
      for (const [, name = ''] of selector.matchAll(/\.([a-z][\w-]*)/g)) {
        definedBy.set(name, [...(definedBy.get(name) ?? []), file.path]);
      }
    }
  }

  const findings: Finding[] = [];
  for (const definition of files) {
    if (!/\/activities\/[^/]+\/activity\.ts$/.test(definition.path)) continue;
    const loaded = new Set<string>();
    const queue = importsOf(definition).filter((target) => target.endsWith('.tsx'));
    for (let next = queue.pop(); next !== undefined; next = queue.pop()) {
      if (loaded.has(next)) continue;
      loaded.add(next);
      const file = byPath.get(next);
      if (file !== undefined && /\.tsx?$/.test(next)) queue.push(...parse(file).imports);
    }
    for (const component of loaded) {
      const file = byPath.get(component);
      if (file === undefined || !component.endsWith('.tsx')) continue;
      for (const name of parse(file).classNames) {
        const sheets = definedBy.get(name) ?? [];
        // A sheet outside the features belongs to the app or its shell, which are always loaded.
        const always = sheets.some((sheet) => !sheet.startsWith('src/features/'));
        if (sheets.length === 0 || always || sheets.some((sheet) => loaded.has(sheet))) continue;
        findings.push({ path: component, detail: `.${name} is styled by ${sheets[0] ?? ''}, which is not imported` });
      }
    }
  }
  return findings;
}

const STRING_READ_ALLOW = new Set([
  'src/core/strings/defineStrings.ts',
  'src/core/strings/defineTranslations.ts',
  'src/core/strings/checkCatalogs.ts',
]);

/**
 * Direct reads of `.text` or `.speech` on a string handle bypass the active locale overlay.
 * Code reads UI text with `t(handle)`, voice text with `spokenText(handle)`, and intrinsic
 * English phonics spellings with `englishText(handle)`.
 */
export function findDirectStringReads(files: readonly SourceFile[]): Finding[] {
  const findings: Finding[] = [];
  for (const file of files) {
    if (STRING_READ_ALLOW.has(file.path) || /\.test\.tsx?$/.test(file.path)) continue;
    if (file.path.includes('/testing/')) continue;
    const { program } = parseSync(file.path, file.text);
    const catalogNames = new Set<string>();
    new Visitor({
      ImportDeclaration(node) {
        const source = node.source.value;
        const isCatalog = /(?:^|\/)strings\.ts$/.test(source) || /\/core\/strings\/shared\/[^/]+\.ts$/.test(source);
        if (!isCatalog) return;
        for (const specifier of node.specifiers) {
          catalogNames.add(specifier.local.name);
        }
      },
    }).visit(program);

    const isCatalogExpr = (node: ESTree.Node): boolean => {
      if (node.type === 'Identifier') return catalogNames.has(node.name);
      if (node.type === 'MemberExpression') return isCatalogExpr(node.object);
      if (node.type === 'ChainExpression') return isCatalogExpr(node.expression);
      return false;
    };

    new Visitor({
      MemberExpression(node) {
        if (node.computed || node.property.type !== 'Identifier') return;
        const prop = node.property.name;
        if (prop !== 'text' && prop !== 'speech') return;
        const obj = node.object;
        const onCatalog = isCatalogExpr(obj);
        const onHandle =
          prop === 'speech' || (obj.type === 'Identifier' && (obj.name === 'handle' || obj.name === 'stringHandle'));
        if (onCatalog || onHandle) {
          findings.push({
            path: file.path,
            detail: `direct .${prop} read (${file.text.slice(node.start, node.end)}): use t(), tIn(), resolveSpoken(), or englishText()`,
          });
        }
      },
    }).visit(program);
  }
  return findings;
}

const OXLINT_DISABLE_DIRECTIVE = /^(?:oxlint|eslint)-disable(?:-next-line|-line)?(?:\s|$)/;
const OXLINT_DISABLE_REASON = /\s--\s+\S/;

/**
 * Every `oxlint-disable` (or `eslint-disable`, which Oxlint also honors) directive must explain
 * why with an inline `-- <reason>` comment. Uses the parser's real comments list so strings and
 * regexes that mention directives never match.
 */
export function findUnexplainedOxlintDisables(files: readonly SourceFile[]): Finding[] {
  const findings: Finding[] = [];
  for (const file of files) {
    const { comments } = parseSync(file.path, file.text);
    for (const comment of comments) {
      const body = comment.value.trim();
      if (!OXLINT_DISABLE_DIRECTIVE.test(body)) continue;
      if (OXLINT_DISABLE_REASON.test(body)) continue;
      findings.push({
        path: file.path,
        detail: `oxlint-disable directive lacks an inline "-- <reason>": ${body}`,
      });
    }
  }
  return findings;
}

export function readSourceTree(root: string, dir: string, extension = /\.(ts|tsx)$/): SourceFile[] {
  return readdirSync(path.join(root, dir), { recursive: true, encoding: 'utf8' })
    .filter((file) => extension.test(file) && !file.split(path.sep).includes('node_modules'))
    .map((file) => {
      const relative = path.posix.join(dir, file.split(path.sep).join('/'));
      return { path: relative, text: readFileSync(path.join(root, relative), 'utf8') };
    });
}
