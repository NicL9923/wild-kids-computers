/**
 * Repository lint rules that Oxlint has no built-in rule for. .oxlintrc.json loads this file as
 * a JS plugin named "wkc". tools/oxlintPlugin.test.ts runs Oxlint on probe files to prove each
 * rule fires where it should.
 */

import { builtinModules } from 'node:module';

interface Node {
  type: string;
  operator?: string;
  name?: Node | string;
  value?: unknown;
  property?: Node;
  callee?: Node;
  object?: Node;
  source?: Node | null;
}

/** The parts of a scope from the scope analysis that the rules read. */
interface Scope {
  readonly childScopes: readonly Scope[];
  readonly references: readonly {
    readonly identifier: Node;
    readonly resolved: { readonly defs: readonly unknown[] } | null;
  }[];
}

interface RuleContext {
  readonly filename: string;
  readonly sourceCode: { getScope(node: Node): Scope };
  report(descriptor: { node: Node; message: string }): void;
}

/**
 * Where native drag and pointer capture are allowed, next to the rule that bans them elsewhere.
 * - The activity kit's useCarry is the one drag implementation, with its click alternative.
 * - The paint studio paints with the pointer and has its sticky pen as the click alternative.
 * Native form controls and text selection need no entry: they use none of the banned names, and
 * the platform already gives them a keyboard alternative.
 */
export const NATIVE_DRAG_EXEMPT = ['src/activityShell/carry/', 'src/features/paint-studio/'] as const;

function isExempt(filename: string): boolean {
  const path = filename.replaceAll('\\', '/');
  return NATIVE_DRAG_EXEMPT.some((prefix) => path.includes(`/${prefix}`) || path.startsWith(prefix));
}

/** Test code runs in Node, under tsconfig.test.json, so the renderer boundary does not reach it. */
function isTestCode(path: string): boolean {
  return /\.test\.tsx?$/.test(path) || path.includes('/testing/');
}

/** The files that read a bundled file with `fetch`. The network block limits it to the bundle. */
export const FETCH_ALLOWED = [
  'src/app/parent-corner/ThirdPartyNotices.tsx',
  'src/audio/createAppAudio.ts',
  'src/features/paint-studio/studio/browserPixels.ts',
] as const;

const NODE_GLOBALS = new Set([
  'process',
  'require',
  'module',
  'exports',
  '__dirname',
  '__filename',
  'Buffer',
  'global',
  'setImmediate',
]);

const NETWORK_GLOBALS = new Set([
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'WebTransport',
  'EventSource',
  'RTCPeerConnection',
]);

/** Objects through which a global can be named, as in `window.fetch`. */
const GLOBAL_OBJECTS = new Set(['window', 'self', 'globalThis']);

const NODE_MODULES = new Set(builtinModules);

function isSystemModule(specifier: string): boolean {
  const [first = ''] = specifier.split('/');
  return specifier.startsWith('node:') || first === 'electron' || NODE_MODULES.has(first);
}

/**
 * Every use in the file of a name that nothing in the file declares: a global, whether or not the
 * lint environment knows it, so `process` counts in browser code too.
 */
function globalReferences(scope: Scope): Node[] {
  const own = scope.references
    .filter((reference) => (reference.resolved?.defs.length ?? 0) === 0)
    .map((reference) => reference.identifier);
  return [...own, ...scope.childScopes.flatMap(globalReferences)];
}

function identifierName(node: Node | string | undefined): string | undefined {
  if (typeof node === 'string') return node;
  if (node?.type === 'JSXIdentifier' || node?.type === 'Identifier')
    return typeof node.name === 'string' ? node.name : undefined;
  return undefined;
}

/** `draggable={false}` turns native drag off, so it is allowed. Anything else turns it on. */
function turnsDragOff(value: unknown): boolean {
  if (typeof value !== 'object' || value === null || !('expression' in value)) return false;
  const expression = value.expression;
  return (
    typeof expression === 'object' &&
    expression !== null &&
    'type' in expression &&
    expression.type === 'Literal' &&
    'value' in expression &&
    expression.value === false
  );
}

const plugin = {
  meta: { name: 'wkc' },
  rules: {
    /**
     * Keeps Node, Electron, and the network out of renderer code (hard rules 1 and 8). The
     * sandbox and the content security policy stop these at run time; this says so while the code
     * is written. The type check alone does not: one `electron` import brings Node types along.
     */
    'renderer-boundary': {
      create(context: RuleContext) {
        const path = context.filename.replaceAll('\\', '/');
        if (isTestCode(path)) return {};
        const mayFetch = FETCH_ALLOWED.some((file) => path.endsWith(`/${file}`) || path === file);
        const nodeMessage =
          'Hard rule 8: renderer code has no Node or Electron. Reach the system through PlatformBridge.';
        const networkMessage =
          'Hard rule 1: the app makes no network request. To read a bundled file, see FETCH_ALLOWED in tools/oxlintPlugin.ts.';
        const complaint = (name: string): string | undefined => {
          if (NODE_GLOBALS.has(name)) return nodeMessage;
          if (name === 'fetch' && mayFetch) return undefined;
          return NETWORK_GLOBALS.has(name) ? networkMessage : undefined;
        };
        const checkSource = (node: Node, source: Node | null | undefined) => {
          if (typeof source?.value === 'string' && isSystemModule(source.value)) {
            context.report({ node, message: nodeMessage });
          }
        };
        const fromSource = (node: Node) => checkSource(node, node.source);
        return {
          ImportDeclaration: fromSource,
          ImportExpression: fromSource,
          ExportNamedDeclaration: fromSource,
          ExportAllDeclaration: fromSource,
          TSImportType: fromSource,
          'Program:exit'(program: Node) {
            for (const node of globalReferences(context.sourceCode.getScope(program))) {
              const message = complaint(identifierName(node) ?? '');
              if (message !== undefined) context.report({ node, message });
            }
          },
          MemberExpression(node: Node) {
            const object = identifierName(node.object);
            const property = identifierName(node.property);
            if (object === undefined || property === undefined) return;
            if (object === 'navigator' && property === 'sendBeacon') {
              context.report({ node, message: networkMessage });
              return;
            }
            const message = GLOBAL_OBJECTS.has(object) ? complaint(property) : undefined;
            if (message !== undefined) context.report({ node, message });
          },
        };
      },
    },
    /**
     * Bans ** and **=. They round like Math.pow, which can differ in the last bit between
     * builds of V8. Paint code uses pow from src/core/paint/math.ts or plain multiplication.
     */
    'no-exponent-operator': {
      create(context: RuleContext) {
        const message =
          'The paint engine needs exact math. Use pow from src/core/paint/math.ts or multiply, not the ** operator.';
        return {
          BinaryExpression(node: Node) {
            if (node.operator === '**') context.report({ node, message });
          },
          AssignmentExpression(node: Node) {
            if (node.operator === '**=') context.report({ node, message });
          },
        };
      },
    },
    /**
     * Bans native drag outside NATIVE_DRAG_EXEMPT: a truthy `draggable`, any `onDrag*` handler,
     * and `setPointerCapture`. Every drag uses useCarry, which also works by click to pick up and
     * click to place (hard rule 7).
     */
    'no-native-drag': {
      create(context: RuleContext) {
        if (isExempt(context.filename)) return {};
        const message =
          'Hard rule 7: move things with useCarry from src/activityShell/carry/useCarry.ts, which also supports click to pick up and click to place.';
        return {
          JSXAttribute(node: Node) {
            const name = identifierName(node.name);
            if (name === undefined) return;
            if (name === 'draggable' && !turnsDragOff(node.value)) context.report({ node, message });
            if (name.startsWith('onDrag')) context.report({ node, message });
          },
          MemberExpression(node: Node) {
            if (identifierName(node.property) === 'setPointerCapture') context.report({ node, message });
          },
        };
      },
    },
  },
};

export default plugin;
