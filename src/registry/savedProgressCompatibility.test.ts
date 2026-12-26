import { describe, expect, it } from 'vitest';
import { isBand, type Band } from '../core/bands.ts';
import { mapOldSentenceBuilderLevel, mapOldTypingCourseStep } from '../core/storage/schemas.ts';
import { activityById } from './activities.ts';

/**
 * Compatibility pins against 0.4.0 (commit bd78b8ef). Saved progress stores `furthestStep` as a
 * zero-based index for sequence activities and `difficulty` as a number per band for rounds
 * activities. Inserting/reordering steps or shrinking/shifting ranges breaks returning children's
 * saves unless a progress migration in `src/core/storage/schemas.ts` remaps the old values.
 */

const RELEASED_0_4_0_STEPS: Readonly<Record<string, readonly string[]>> = {
  'shortcut-workshop': [
    'select-all',
    'copy',
    'paste',
    'cut',
    'undo',
    'save',
    'copy-and-paste',
    'cut-and-paste',
    'undo-twice',
    'all-together',
  ],
  'typing-course': [
    'f-and-j',
    'd-and-k',
    's-and-l',
    'a-and-semicolon',
    'home-row-words',
    'g-and-h',
    'e-and-i',
    'r-and-u',
    't-and-y',
    'top-row-words',
    'w-and-o',
    'q-and-p',
    'v-and-m',
    'c-and-comma',
    'n-and-b',
    'x-and-period',
    'z-and-slash',
    'shift',
    'sentence-park',
    'sentence-picnic',
  ],
  'robot-first-steps': [
    'firstStep',
    'pickTheArrow',
    'keepGoing',
    'aroundTheCorner',
    'planTwoSteps',
    'upAndOver',
    'littleStep',
    'cup',
    'stairs',
    'box',
  ],
  'robot-patterns': [
    'bigStairs',
    'longLine',
    'repeatStairs',
    'fixTheSlide',
    'dashedLine',
    'twoColorBox',
    'fixTheCandyStripe',
    'castleWall',
    'threeStripes',
    'fixTheWindows',
  ],
  'robot-inventor': [
    'turtleSquare',
    'triangle',
    'hexagon',
    'fivePointStar',
    'rowOfSquares',
    'squareFlower',
    'twinBoxes',
    'twoHouses',
    'petalFlower',
    'flowerGarden',
  ],
};

/** Sequence activities whose 0.4.0 step indices were remapped in progressDocument v1 -> v2. */
const MIGRATED_STEP_INDEX: Readonly<Record<string, (oldIndex: number) => number>> = {
  'typing-course': mapOldTypingCourseStep,
};

interface Range {
  readonly min: number;
  readonly max: number;
}

const RELEASED_0_4_0_RANGES: Readonly<Record<string, Partial<Readonly<Record<Band, Range>>>>> = {
  'any-key-party': { 'band-3-5': { min: 1, max: 4 } },
  'arrow-key-maze': { 'band-3-5': { min: 1, max: 4 }, 'band-6-8': { min: 3, max: 8 } },
  'big-letters': { 'band-6-8': { min: 1, max: 6 }, 'band-9-12': { min: 3, max: 8 } },
  'catch-the-fireflies': { 'band-3-5': { min: 1, max: 5 }, 'band-6-8': { min: 3, max: 8 } },
  'climb-the-tall-tree': { 'band-6-8': { min: 1, max: 6 } },
  'find-the-key': { 'band-3-5': { min: 1, max: 4 }, 'band-6-8': { min: 3, max: 8 } },
  'fix-the-sentence': { 'band-6-8': { min: 1, max: 6 }, 'band-9-12': { min: 3, max: 8 } },
  'follow-the-trail': { 'band-3-5': { min: 1, max: 5 }, 'band-6-8': { min: 3, max: 8 } },
  'knock-knock': { 'band-6-8': { min: 1, max: 6 } },
  'pack-the-picnic': { 'band-3-5': { min: 1, max: 5 }, 'band-6-8': { min: 3, max: 8 } },
  'pop-the-seed-pods': { 'band-3-5': { min: 1, max: 6 } },
  'sliders-and-dials': { 'band-6-8': { min: 1, max: 7 } },
  'space-and-enter': { 'band-3-5': { min: 1, max: 4 }, 'band-6-8': { min: 3, max: 8 } },
  'trackpad-moves': { 'band-6-8': { min: 1, max: 6 }, 'band-9-12': { min: 3, max: 8 } },
  'two-buttons': { 'band-6-8': { min: 1, max: 6 }, 'band-9-12': { min: 4, max: 9 } },
  'type-the-word': { 'band-6-8': { min: 1, max: 6 } },
  'wake-the-meadow': { 'band-3-5': { min: 1, max: 6 } },
  'zoom-explorer': { 'band-6-8': { min: 1, max: 6 }, 'band-9-12': { min: 3, max: 8 } },
  'add-and-subtract': { 'band-3-5': { min: 1, max: 4 }, 'band-6-8': { min: 3, max: 10 } },
  'alphabet-order': { 'band-3-5': { min: 1, max: 4 }, 'band-6-8': { min: 2, max: 8 } },
  'animal-homes': { 'band-3-5': { min: 1, max: 4 }, 'band-6-8': { min: 3, max: 6 } },
  'big-and-small': { 'band-3-5': { min: 1, max: 5 }, 'band-6-8': { min: 3, max: 8 } },
  'big-sums': { 'band-9-12': { min: 1, max: 6 } },
  'build-a-body': { 'band-3-5': { min: 1, max: 4 } },
  'build-the-word': { 'band-3-5': { min: 1, max: 4 }, 'band-6-8': { min: 3, max: 8 } },
  'color-match': { 'band-3-5': { min: 1, max: 8 } },
  'count-the-flowers': { 'band-3-5': { min: 1, max: 5 }, 'band-6-8': { min: 3, max: 10 } },
  'days-and-months': { 'band-6-8': { min: 1, max: 8 } },
  'decimals-on-the-line': { 'band-9-12': { min: 1, max: 6 } },
  'find-the-letter': { 'band-3-5': { min: 1, max: 5 }, 'band-6-8': { min: 3, max: 9 } },
  'find-the-part': { 'band-3-5': { min: 1, max: 5 } },
  'first-sound': { 'band-3-5': { min: 1, max: 5 }, 'band-6-8': { min: 3, max: 7 } },
  fractions: { 'band-6-8': { min: 1, max: 5 }, 'band-9-12': { min: 3, max: 8 } },
  jigsaw: { 'band-3-5': { min: 1, max: 5 }, 'band-6-8': { min: 3, max: 8 }, 'band-9-12': { min: 6, max: 10 } },
  'letter-sounds': { 'band-3-5': { min: 1, max: 5 }, 'band-6-8': { min: 3, max: 8 } },
  'make-ten': { 'band-3-5': { min: 1, max: 3 }, 'band-6-8': { min: 2, max: 7 } },
  'match-numeral-to-quantity': { 'band-3-5': { min: 1, max: 5 }, 'band-6-8': { min: 3, max: 8 } },
  mazes: { 'band-3-5': { min: 1, max: 4 }, 'band-6-8': { min: 3, max: 8 }, 'band-9-12': { min: 6, max: 10 } },
  'memory-pairs': { 'band-3-5': { min: 1, max: 4 }, 'band-6-8': { min: 3, max: 8 }, 'band-9-12': { min: 6, max: 10 } },
  'mirror-symmetry': { 'band-6-8': { min: 1, max: 6 }, 'band-9-12': { min: 3, max: 8 } },
  'missing-letter': { 'band-6-8': { min: 1, max: 8 } },
  'more-or-fewer': { 'band-3-5': { min: 1, max: 5 }, 'band-6-8': { min: 3, max: 8 } },
  'number-line': { 'band-6-8': { min: 1, max: 6 }, 'band-9-12': { min: 4, max: 9 } },
  'odd-one-out': { 'band-3-5': { min: 1, max: 4 }, 'band-6-8': { min: 2, max: 6 } },
  'picture-sudoku': {
    'band-3-5': { min: 1, max: 4 },
    'band-6-8': { min: 3, max: 8 },
    'band-9-12': { min: 6, max: 10 },
  },
  'read-and-find-out': { 'band-9-12': { min: 1, max: 4 } },
  'rhyming-pairs': { 'band-3-5': { min: 1, max: 3 }, 'band-6-8': { min: 2, max: 6 } },
  'same-amount': { 'band-9-12': { min: 1, max: 6 } },
  'sentence-builder': { 'band-6-8': { min: 1, max: 6 }, 'band-9-12': { min: 5, max: 9 } },
  'shape-builder': { 'band-3-5': { min: 1, max: 4 }, 'band-6-8': { min: 3, max: 6 } },
  'shape-sorter': { 'band-3-5': { min: 1, max: 5 }, 'band-6-8': { min: 4, max: 8 } },
  'share-it-out': { 'band-9-12': { min: 1, max: 6 } },
  'sight-words': { 'band-6-8': { min: 1, max: 8 } },
  'skip-counting': { 'band-6-8': { min: 1, max: 5 }, 'band-9-12': { min: 4, max: 8 } },
  'sliding-puzzle': {
    'band-3-5': { min: 1, max: 4 },
    'band-6-8': { min: 3, max: 8 },
    'band-9-12': { min: 6, max: 10 },
  },
  'tell-the-time': { 'band-6-8': { min: 1, max: 6 }, 'band-9-12': { min: 4, max: 8 } },
  'times-tables': { 'band-6-8': { min: 1, max: 5 }, 'band-9-12': { min: 3, max: 9 } },
  'what-comes-next': { 'band-3-5': { min: 1, max: 4 }, 'band-6-8': { min: 3, max: 8 } },
  controls: { 'band-6-8': { min: 1, max: 6 }, 'band-9-12': { min: 3, max: 8 } },
  'copy-and-paste': { 'band-6-8': { min: 1, max: 3 }, 'band-9-12': { min: 2, max: 4 } },
  'files-and-folders': { 'band-6-8': { min: 1, max: 5 }, 'band-9-12': { min: 3, max: 8 } },
  'find-it': { 'band-9-12': { min: 1, max: 6 } },
  'fix-it': { 'band-6-8': { min: 1, max: 6 }, 'band-9-12': { min: 3, max: 8 } },
  menus: { 'band-6-8': { min: 1, max: 5 }, 'band-9-12': { min: 3, max: 7 } },
  'messages-and-strangers': { 'band-6-8': { min: 1, max: 4 }, 'band-9-12': { min: 2, max: 5 } },
  'move-and-resize': { 'band-6-8': { min: 1, max: 6 }, 'band-9-12': { min: 3, max: 10 } },
  'open-and-close': { 'band-3-5': { min: 1, max: 4 }, 'band-6-8': { min: 3, max: 8 } },
  'parts-of-a-computer': { 'band-3-5': { min: 1, max: 4 }, 'band-6-8': { min: 3, max: 6 } },
  'pop-ups-and-tricks': { 'band-6-8': { min: 1, max: 4 }, 'band-9-12': { min: 2, max: 5 } },
  'save-and-open': { 'band-6-8': { min: 1, max: 5 }, 'band-9-12': { min: 3, max: 8 } },
  'secrets-stay-secret': { 'band-6-8': { min: 1, max: 4 }, 'band-9-12': { min: 2, max: 5 } },
  'switch-windows': { 'band-6-8': { min: 1, max: 6 }, 'band-9-12': { min: 3, max: 7 } },
  trash: { 'band-6-8': { min: 1, max: 5 }, 'band-9-12': { min: 3, max: 8 } },
  'undo-and-redo': { 'band-6-8': { min: 1, max: 4 }, 'band-9-12': { min: 3, max: 6 } },
};

/**
 * Known 0.4.0 -> 0.5.0 range changes reviewed and explicitly accounted for. Adding an entry here
 * without a migration in src/core/storage/schemas.ts requires explicit sign-off.
 */
const ACKNOWLEDGED_0_5_0_RANGE_CHANGES: Readonly<Record<string, Partial<Readonly<Record<Band, Range>>>>> = {
  // Migrated by mapOldSentenceBuilderLevel in progressDocument v1 -> v2.
  'sentence-builder': { 'band-9-12': { min: 1, max: 4 } },
  // 0.5.0 raised min from 1 to 3 (old saves 1..2 clamp up to 3); noted in F3.md.
  'big-sums': { 'band-9-12': { min: 3, max: 6 } },
  'share-it-out': { 'band-9-12': { min: 3, max: 6 } },
  // 0.5.0 raised min from 4 to 6 and added tiers 9..10 (old saves 4..5 clamp up to 6); noted in F3.md.
  'tell-the-time': { 'band-9-12': { min: 6, max: 10 } },
  // 0.5.0 tightened band-6-8 max from 8 to 7 and raised band-9-12 min from 6 to 8; noted in F3.md.
  'picture-sudoku': { 'band-6-8': { min: 3, max: 7 }, 'band-9-12': { min: 8, max: 10 } },
  // 0.5.0 appended two longer-passage tiers (old saves 1..4 stay at 1..4).
  'read-and-find-out': { 'band-9-12': { min: 1, max: 6 } },
  // 0.5.0 appended final-e and vowel-team tiers (old saves 3..8 stay at 3..8).
  'build-the-word': { 'band-6-8': { min: 3, max: 10 } },
  // 0.5.0 removed one tier from JOINING (old save 5 clamps down to 4); noted in F3.md.
  'find-the-part': { 'band-3-5': { min: 1, max: 4 } },
  // 0.5.0 merged repeat tiers 7..8 into 7 and added growing patterns at 8..10 for band-9-12 (old band-6-8 save 8 clamps down to 7); noted in F3.md.
  'what-comes-next': { 'band-6-8': { min: 3, max: 7 } },
};

describe('0.4.0 saved progress compatibility', () => {
  it('keeps every released sequence step reachable at its 0.4.0 index or via migration', () => {
    for (const [id, oldSteps] of Object.entries(RELEASED_0_4_0_STEPS)) {
      const definition = activityById(id);
      if (definition?.kind !== 'sequence') {
        throw new Error(`Released sequence activity "${id}" is missing or changed kind without a progress migration.`);
      }
      const migrate = MIGRATED_STEP_INDEX[id] ?? ((index: number) => index);
      const currentIds = definition.steps.map((step) => step.id);
      for (const [oldIndex, stepId] of oldSteps.entries()) {
        const mappedIndex = migrate(oldIndex);
        expect(
          currentIds[mappedIndex],
          `Activity "${id}" moved 0.4.0 step "${stepId}" (index ${oldIndex} -> mapped ${mappedIndex}). Add a progress migration in src/core/storage/schemas.ts before moving released steps.`,
        ).toBe(stepId);
      }
    }
  });

  it('pins every released rounds activity difficulty range to 0.4.0 unless migrated or acknowledged', () => {
    const mismatches: string[] = [];
    for (const [id, bands] of Object.entries(RELEASED_0_4_0_RANGES)) {
      const definition = activityById(id);
      if (definition?.kind !== 'rounds') {
        mismatches.push(`Released rounds activity "${id}" is missing or changed kind without a progress migration.`);
        continue;
      }
      for (const [band, oldRange] of Object.entries(bands)) {
        if (!isBand(band) || oldRange === undefined) continue;
        const expected = ACKNOWLEDGED_0_5_0_RANGE_CHANGES[id]?.[band] ?? oldRange;
        const current = definition.difficulty[band];
        if (current?.min !== expected.min || current.max !== expected.max) {
          mismatches.push(
            `Activity "${id}" changed its difficulty range for ${band} from ${JSON.stringify(oldRange)} to ${JSON.stringify(current)} (expected ${JSON.stringify(expected)}). Add a progress migration in src/core/storage/schemas.ts (or record it after review).`,
          );
        }
      }
    }
    expect(mismatches).toEqual([]);
    // Confirm the Sentence builder migration covers both ends of the 0.4.0 band-9-12 range.
    expect(mapOldSentenceBuilderLevel(5)).toBe(1);
    expect(mapOldSentenceBuilderLevel(9)).toBe(4);
  });
});
