/**
 * What the weekly mutation run mutates, in one scope per job, and the score each scope must
 * reach. `npm run mutation` runs every scope together; set WKC_MUTATION_SCOPE to run one.
 *
 * docs/architecture.md: paint math, level generators, the difficulty model (in
 * src/core/activityKit), and storage validation, all in src/core, and the storage files of the
 * main process. From the paint engine, that means the math and the pixel arithmetic: the golden
 * image tests cover the tools, tips, and effects built on them.
 *
 * Core is split into 3 balanced shards and features into 8 balanced shards so no weekly job
 * approaches the workflow timeout.
 */

interface MutationScope {
  /** Stryker patterns, applied in order: a `!` pattern removes what an earlier one added. */
  readonly mutate: readonly string[];
  /** The run fails below this mutation score. */
  readonly passingScore: number;
}

export const MUTATION_SCOPES = {
  'core-engine': {
    passingScore: 80,
    mutate: [
      'src/core/activityKit/**/*.ts',
      'src/core/bands.ts',
      'src/core/qr/**/*.ts',
      'src/core/paint/math.ts',
      'src/core/paint/color.ts',
      'src/core/paint/rect.ts',
      'src/core/paint/raster.ts',
      'src/core/paint/recolor.ts',
      'src/core/paint/warp.ts',
      'src/core/paint/scatter.ts',
      '!src/**/*.test.ts',
      '!src/core/**/testing/**',
    ],
  },
  // Catch-all for src/core modules outside core-engine and core-storage, so new core folders
  // enter mutation testing automatically.
  'core-platform': {
    passingScore: 80,
    mutate: [
      'src/core/**/*.ts',
      '!src/**/*.test.ts',
      '!src/core/**/testing/**',
      '!src/core/activityKit/**',
      '!src/core/bands.ts',
      '!src/core/paint/**',
      '!src/core/qr/**',
      '!src/core/storage/**',
      // Static data, copy, and SVG outline catalogs. Keep shared/index.ts for numberHandle.
      '!src/core/curriculum/catalog/strings.ts',
      '!src/core/curriculum/outlines.ts',
      '!src/core/strings/shared/*.ts',
      'src/core/strings/shared/index.ts',
    ],
  },
  'core-storage': {
    passingScore: 80,
    mutate: ['src/core/storage/**/*.ts', '!src/**/*.test.ts', '!src/core/**/testing/**'],
  },
  'features-computer-skills': {
    passingScore: 80,
    mutate: ['src/features/computer-skills/activities/*/level.ts'],
  },
  'features-early-learning-a-m': {
    passingScore: 80,
    mutate: [
      'src/features/early-learning/activities/[a-m]*/level.ts',
      // Pure helpers and state validation for the first half of early learning activities.
      'src/features/early-learning/activities/color-match/state.ts',
      'src/features/early-learning/activities/days-and-months/names.ts',
      'src/features/early-learning/activities/fractions/names.ts',
      // The alphabet and choice rules every letters and reading level generator builds on.
      'src/features/early-learning/reading/alphabet.ts',
      'src/features/early-learning/reading/choices.ts',
    ],
  },
  'features-early-learning-n-z': {
    passingScore: 80,
    mutate: [
      'src/features/early-learning/activities/[n-z]*/level.ts',
      // Pure clock helpers for tell-the-time.
      'src/features/early-learning/activities/tell-the-time/clockHands.ts',
      'src/features/early-learning/activities/tell-the-time/timeWords.ts',
      // The choice and scatter helpers the number and math level generators share.
      'src/features/early-learning/math/choices.ts',
      'src/features/early-learning/math/scatter.ts',
      // The picture sets, scenes, and picture check the memory and logic level generators build on.
      'src/features/early-learning/logic/pictures.ts',
      'src/features/early-learning/logic/scene.ts',
      'src/features/early-learning/logic/pieceDetail.ts',
      // SVG shape math shared across early learning shape activities.
      'src/features/early-learning/shapes/shapes.ts',
    ],
  },
  'features-life-prep': {
    passingScore: 80,
    mutate: ['src/features/life-prep/activities/*/level.ts'],
  },
  'features-robot-painter': {
    passingScore: 80,
    mutate: ['src/features/robot-painter/engine/!(*.test).ts', 'src/features/robot-painter/activities/*/level.ts'],
  },
  'features-toy-desktop-lessons': {
    passingScore: 80,
    mutate: ['src/features/toy-desktop/activities/*/level.ts', 'src/features/toy-desktop/lessons/*/level.ts'],
  },
  // The three largest toy desktop model modules, split out so both model shards stay balanced.
  'features-toy-desktop-model-core': {
    passingScore: 80,
    mutate: [
      'src/features/toy-desktop/model/desktop.ts',
      'src/features/toy-desktop/model/fileSystem.ts',
      'src/features/toy-desktop/model/textEditor.ts',
    ],
  },
  'features-toy-desktop-model-apps': {
    passingScore: 80,
    mutate: [
      'src/features/toy-desktop/model/**/*.ts',
      '!src/**/*.test.ts',
      '!src/features/toy-desktop/model/desktop.ts',
      '!src/features/toy-desktop/model/fileSystem.ts',
      '!src/features/toy-desktop/model/textEditor.ts',
    ],
  },
  // Measured 2026-12-29 with ignoreStatic: true over 1,529 mutants (1,500 active + 29 ignored):
  // fileStore.ts 73.65, atomicWrite.ts 76.09, together 73.80. Passing floor stays at 65.
  storage: {
    passingScore: 65,
    mutate: ['electron/main/fileStore.ts', 'electron/main/atomicWrite.ts'],
  },
} as const satisfies Readonly<Record<string, MutationScope>>;
