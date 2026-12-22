/**
 * What the weekly mutation run mutates, in one scope per job, and the score each scope must
 * reach. `npm run mutation` runs every scope together; set WKC_MUTATION_SCOPE to run one.
 *
 * docs/architecture.md: paint math, level generators, the difficulty model (in
 * src/core/activityKit), and storage validation, all in src/core, and the storage files of the
 * main process. From the paint engine, that means the math and the pixel arithmetic: the golden
 * image tests cover the tools, tips, and effects built on them.
 */

interface MutationScope {
  /** Stryker patterns, applied in order: a `!` pattern removes what an earlier one added. */
  readonly mutate: readonly string[];
  /** The run fails below this mutation score. */
  readonly passingScore: number;
}

export const MUTATION_SCOPES: Readonly<Record<'core' | 'features' | 'storage', MutationScope>> = {
  core: {
    passingScore: 80,
    mutate: [
      'src/core/**/*.ts',
      '!src/**/*.test.ts',
      '!src/core/**/testing/**',
      // Static data, copy, and SVG outline catalogs. Keep shared/index.ts for numberHandle.
      '!src/core/curriculum/catalog/strings.ts',
      '!src/core/curriculum/outlines.ts',
      '!src/core/strings/shared/*.ts',
      'src/core/strings/shared/index.ts',
      '!src/core/paint/**',
      'src/core/paint/math.ts',
      'src/core/paint/color.ts',
      'src/core/paint/rect.ts',
      'src/core/paint/raster.ts',
      'src/core/paint/recolor.ts',
      'src/core/paint/warp.ts',
      'src/core/paint/scatter.ts',
    ],
  },
  features: {
    passingScore: 80,
    mutate: [
      // The toy desktop model, which every toy desktop lesson's level and goal check builds on.
      'src/features/toy-desktop/model/**/*.ts',
      '!src/**/*.test.ts',
      'src/features/robot-painter/engine/!(*.test).ts',
      // Every activity's level generator, toy desktop lessons included.
      'src/features/*/activities/*/level.ts',
      'src/features/toy-desktop/lessons/*/level.ts',
      // The alphabet and choice rules every letters and reading level generator builds on.
      'src/features/early-learning/reading/alphabet.ts',
      'src/features/early-learning/reading/choices.ts',
      // The choice and scatter helpers the number and math level generators share.
      'src/features/early-learning/math/choices.ts',
      'src/features/early-learning/math/scatter.ts',
      // The picture sets, scenes, and picture check the memory and logic level generators build on.
      'src/features/early-learning/logic/pictures.ts',
      'src/features/early-learning/logic/scene.ts',
      'src/features/early-learning/logic/pieceDetail.ts',
      // Pure Early Learning logic, naming, state validation, and SVG shape math.
      'src/features/early-learning/activities/tell-the-time/clockHands.ts',
      'src/features/early-learning/activities/tell-the-time/timeWords.ts',
      'src/features/early-learning/activities/fractions/names.ts',
      'src/features/early-learning/activities/days-and-months/names.ts',
      'src/features/early-learning/activities/color-match/state.ts',
      'src/features/early-learning/shapes/shapes.ts',
    ],
  },
  // Measured 2026-12-22 over 542 mutants: fileStore.ts 71.8, atomicWrite.ts 60.4, together 69.8.
  // The passing score sits a little under that. Raise it as the tests improve.
  storage: {
    passingScore: 65,
    mutate: ['electron/main/fileStore.ts', 'electron/main/atomicWrite.ts'],
  },
};
