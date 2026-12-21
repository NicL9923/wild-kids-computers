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

export function readSourceTree(root: string, dir: string): SourceFile[] {
  return readdirSync(path.join(root, dir), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.(ts|tsx)$/.test(file))
    .map((file) => {
      const relative = path.posix.join(dir, file.split(path.sep).join('/'));
      return { path: relative, text: readFileSync(path.join(root, relative), 'utf8') };
    });
}
