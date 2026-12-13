import { type ESTree, parseSync, Visitor } from 'vite';
import { z } from 'zod';

const specSchema = z.object({
  file: z.string(),
  line: z.int(),
  column: z.int(),
  tags: z.array(z.string()),
  tests: z.array(z.object({ expectedStatus: z.string() })),
});
export type ListedSpec = z.infer<typeof specSchema>;

const suiteSchema = z.object({
  specs: z.array(specSchema).optional(),
  suites: z.array(z.unknown()).optional(),
});

// forEachBand puts tests in nested suites whose own file can be a support module.
export function collectSpecs(report: unknown): ListedSpec[] {
  const { specs, suites } = suiteSchema.parse(report);
  return [...(specs ?? []), ...(suites ?? []).flatMap(collectSpecs)];
}

function isAssertion({ callee }: ESTree.CallExpression): boolean {
  if (
    callee.type !== 'MemberExpression' ||
    callee.property.type !== 'Identifier' ||
    !callee.property.name.startsWith('to')
  )
    return false;
  const receiver = callee.object;
  const assertion =
    receiver.type === 'MemberExpression' && receiver.property.type === 'Identifier' && receiver.property.name === 'not'
      ? receiver.object
      : receiver;
  return (
    assertion.type === 'CallExpression' && assertion.callee.type === 'Identifier' && assertion.callee.name === 'expect'
  );
}

function disablesTest({ callee }: ESTree.CallExpression): boolean {
  return (
    callee.type === 'MemberExpression' &&
    callee.object.type === 'Identifier' &&
    callee.object.name === 'test' &&
    callee.property.type === 'Identifier' &&
    ['skip', 'fixme', 'fail'].includes(callee.property.name)
  );
}

/**
 * --list gives every test a result status of "skipped". expectedStatus distinguishes disabled
 * tests and suites. It cannot see a skip inside a callback, or tell an empty body from a real one.
 * Match the exact call site so a nearby test cannot supply the missing assertion.
 */
export function hasPlacementTest(id: string, text: string, listed: readonly ListedSpec[]): boolean {
  const file = `e2e/activities/${id}.spec.ts`;
  const sites = listed.filter(
    (spec) =>
      spec.file === file &&
      spec.tags.includes('click-to-place') &&
      spec.tests.some((test) => test.expectedStatus === 'passed'),
  );
  if (sites.length === 0) return false;

  const calls: ESTree.CallExpression[] = [];
  new Visitor({ CallExpression: (call) => calls.push(call) }).visit(parseSync(file, text).program);
  return calls.some((call) => {
    if (call.callee.type !== 'Identifier' || call.callee.name !== 'test') return false;
    const callback = call.arguments.at(-1);
    if (callback?.type !== 'ArrowFunctionExpression' && callback?.type !== 'FunctionExpression') return false;
    const before = text.slice(0, call.start);
    const line = before.split('\n').length;
    const column = call.start - before.lastIndexOf('\n');
    if (!sites.some((site) => site.line === line && site.column === column)) return false;
    if (!callback.body) return false;
    const { start, end } = callback.body;
    const body = calls.filter((node) => node.start >= start && node.end <= end);
    return !body.some(disablesTest) && body.some(isAssertion);
  });
}
