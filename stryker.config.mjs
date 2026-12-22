import { MUTATION_SCOPES } from './tools/mutationScopes.ts';

const only = process.env['WKC_MUTATION_SCOPE'];
if (only !== undefined && !Object.hasOwn(MUTATION_SCOPES, only)) {
  throw new Error(`WKC_MUTATION_SCOPE must be one of ${Object.keys(MUTATION_SCOPES).join(', ')}, not "${only}".`);
}
const scopes = only === undefined ? Object.values(MUTATION_SCOPES) : [MUTATION_SCOPES[only]];

const config = {
  packageManager: 'npm',
  testRunner: 'vitest',
  plugins: ['@stryker-mutator/vitest-runner'],
  vitest: { configFile: 'vite.config.ts' },
  mutate: scopes.flatMap((scope) => [...scope.mutate]),
  coverageAnalysis: 'perTest',
  // The first pass runs every related test instrumented. For the core scope that takes longer
  // than Stryker's default of five minutes, and the run stops before testing any mutant.
  dryRunTimeoutMinutes: 40,
  reporters: ['clear-text', 'progress', 'html'],
  htmlReporter: { fileName: 'reports/mutation/index.html' },
  // All scopes together pass at the usual score. One scope alone passes at its own.
  thresholds: { high: 90, low: 80, break: only === undefined ? 80 : scopes[0].passingScore },
  tempDirName: '.stryker-tmp',
  cleanTempDir: 'always',
  // Stryker rewrites tsconfig paths that point outside its sandbox, using the TypeScript JS API.
  // TypeScript 7 has no JS API, and no tsconfig here points outside the repository, so point
  // the rewrite at a file that does not exist and Stryker skips it.
  tsconfigFile: 'stryker-skips-tsconfig-rewrite.json',
};

export default config;
