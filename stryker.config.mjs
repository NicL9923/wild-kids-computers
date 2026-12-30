import { MUTATION_SCOPES } from './tools/mutationScopes.ts';

/**
 * @typedef {{ readonly mutate: readonly string[]; readonly passingScore: number }} ScopeConfig
 */

/**
 * Reads an environment variable without relying on Node's ambient `process` type in this `.mjs` file.
 * @param {string} name
 * @returns {string | undefined}
 */
function readEnv(name) {
  /** @type {unknown} */
  const proc = Reflect.get(globalThis, 'process');
  if (typeof proc !== 'object' || proc === null) return undefined;
  /** @type {unknown} */
  const env = Reflect.get(proc, 'env');
  if (typeof env !== 'object' || env === null) return undefined;
  /** @type {unknown} */
  const value = Reflect.get(env, name);
  return typeof value === 'string' ? value : undefined;
}

/** @type {ReadonlyArray<readonly [string, ScopeConfig]>} */
const scopeEntries = Object.entries(MUTATION_SCOPES);
const only = readEnv('WKC_MUTATION_SCOPE');

const matched = only === undefined ? scopeEntries : scopeEntries.filter(([name]) => name === only);
if (only !== undefined && matched.length === 0) {
  throw new Error(`WKC_MUTATION_SCOPE must be one of ${scopeEntries.map(([name]) => name).join(', ')}, not "${only}".`);
}
const scopes = matched.map(([, scope]) => scope);

const config = {
  packageManager: 'npm',
  testRunner: 'vitest',
  plugins: ['@stryker-mutator/vitest-runner'],
  vitest: { configFile: 'vite.config.ts' },
  mutate: scopes.flatMap((scope) => [...scope.mutate]),
  coverageAnalysis: 'perTest',
  ignoreStatic: true,
  // The first pass runs every related test instrumented. Larger shards can exceed Stryker's
  // default five-minute dry-run timeout and stop before testing any mutant.
  dryRunTimeoutMinutes: 40,
  reporters: ['clear-text', 'progress', 'html'],
  htmlReporter: { fileName: 'reports/mutation/index.html' },
  // All scopes together pass at the usual score. One scope alone passes at its own.
  thresholds: { high: 90, low: 80, break: only === undefined ? 80 : (scopes[0]?.passingScore ?? 80) },
  tempDirName: '.stryker-tmp',
  cleanTempDir: 'always',
  // Stryker rewrites tsconfig paths that point outside its sandbox, using the TypeScript JS API.
  // TypeScript 7 has no JS API, and no tsconfig here points outside the repository, so point
  // the rewrite at a file that does not exist and Stryker skips it.
  tsconfigFile: 'stryker-skips-tsconfig-rewrite.json',
};

export default config;
