import { describe, expect, it } from 'vitest';
import type { Band } from '../bands.ts';
import {
  progressDocument,
  settingsDocument,
  type ActivityProgress,
  type ProgressDocument,
} from '../storage/schemas.ts';
import {
  isPrerequisiteMet,
  isReadingReadyForYoungest,
  READING_GATEWAY_ID,
  READING_READY_LEVEL,
  somethingNewFor,
  type OfferCandidate,
} from './somethingNew.ts';

const DAY_1 = new Date(2026, 10, 10, 10, 0).getTime();
const DAY_2 = new Date(2026, 10, 11, 10, 0).getTime();

function secureRounds(level: number, lookBand: Band): ActivityProgress {
  return {
    difficulty: level,
    daysPracticed: ['2026-11-10', '2026-11-11'],
    recentRounds: [
      { mistakes: 0, hintsUsed: 0, level, lookBand, at: DAY_1 },
      { mistakes: 0, hintsUsed: 0, level, lookBand, at: DAY_1 + 1000 },
      { mistakes: 0, hintsUsed: 0, level, lookBand, at: DAY_1 + 2000 },
      { mistakes: 0, hintsUsed: 0, level, lookBand, at: DAY_2 },
      { mistakes: 0, hintsUsed: 0, level, lookBand, at: DAY_2 + 1000 },
    ],
  };
}

function progressOf(activities: Record<string, ActivityProgress>): ProgressDocument {
  return { ...progressDocument.defaults(), activities };
}

const LETTER_SOUNDS: OfferCandidate = {
  id: 'letter-sounds',
  area: 'early-learning',
  group: 'letters',
  order: 10,
  bands: ['band-3-5', 'band-6-8'],
  kind: 'rounds',
  inputs: ['click'],
  difficulty: { 'band-3-5': { min: 1, max: 5 }, 'band-6-8': { min: 3, max: 8 } },
};

const BUILD_THE_WORD: OfferCandidate = {
  id: 'build-the-word',
  area: 'early-learning',
  group: 'letters',
  order: 20,
  bands: ['band-3-5', 'band-6-8'],
  kind: 'rounds',
  inputs: ['click', 'drag'],
  difficulty: { 'band-3-5': { min: 1, max: 4 }, 'band-6-8': { min: 3, max: 8 } },
};

const SIGHT_WORDS: OfferCandidate = {
  id: READING_GATEWAY_ID,
  area: 'early-learning',
  group: 'letters',
  order: 30,
  bands: ['band-6-8'],
  follows: ['letter-sounds', 'build-the-word'],
  reading: 'words',
  kind: 'rounds',
  inputs: ['click'],
  difficulty: { 'band-6-8': { min: 1, max: 8 } },
};

const READ_AND_FIND_PICTURE: OfferCandidate = {
  id: 'read-and-find-the-picture',
  area: 'early-learning',
  group: 'letters',
  order: 40,
  bands: ['band-6-8'],
  follows: [READING_GATEWAY_ID],
  reading: 'words',
  kind: 'rounds',
  inputs: ['click'],
  difficulty: { 'band-6-8': { min: 1, max: 6 } },
};

const READ_AND_FIND_OUT: OfferCandidate = {
  id: 'read-and-find-out',
  area: 'early-learning',
  group: 'letters',
  order: 50,
  bands: ['band-9-12'],
  follows: ['read-and-find-the-picture'],
  reading: 'sentences',
  kind: 'rounds',
  inputs: ['click'],
  difficulty: { 'band-9-12': { min: 1, max: 8 } },
};

const ROBOT_FIRST: OfferCandidate = {
  id: 'robot-first-steps',
  area: 'robot-painter',
  order: 10,
  bands: ['band-3-5', 'band-6-8'],
  kind: 'sequence',
  inputs: ['click', 'drag'],
};

const ROBOT_PATTERNS: OfferCandidate = {
  id: 'robot-patterns',
  area: 'robot-painter',
  order: 20,
  bands: ['band-6-8', 'band-9-12'],
  follows: ['robot-first-steps'],
  kind: 'sequence',
  inputs: ['click', 'drag'],
};

const CATALOG = [
  LETTER_SOUNDS,
  BUILD_THE_WORD,
  SIGHT_WORDS,
  READ_AND_FIND_PICTURE,
  READ_AND_FIND_OUT,
  ROBOT_FIRST,
  ROBOT_PATTERNS,
];

describe('somethingNewFor and reading readiness bootstrap', () => {
  it('offers nothing when prerequisites are not yet met', () => {
    const offer = somethingNewFor(CATALOG, {
      area: 'early-learning',
      groups: ['letters'],
      band: 'band-3-5',
      settings: settingsDocument.defaults(),
      progress: progressOf({ 'letter-sounds': secureRounds(5, 'band-3-5') }),
    });
    expect(offer).toBeNull();
  });

  it('bootstraps reading for band-3-5 via sight-words once letter-sounds and build-the-word are secure', () => {
    const settings = settingsDocument.defaults();
    const readyForBootstrap = progressOf({
      'letter-sounds': secureRounds(5, 'band-3-5'),
      'build-the-word': secureRounds(4, 'band-3-5'),
    });

    expect(isReadingReadyForYoungest(readyForBootstrap, settings)).toBe(false);
    const firstOffer = somethingNewFor(CATALOG, {
      area: 'early-learning',
      groups: ['letters'],
      band: 'band-3-5',
      settings,
      progress: readyForBootstrap,
    });
    expect(firstOffer?.id).toBe(READING_GATEWAY_ID);

    // Once the child opens sight-words (in foundActivities), read-and-find-the-picture stays held
    // back until sight-words is secure at level 4 in band-3-5.
    const withFoundSightWords = { ...settings, foundActivities: [READING_GATEWAY_ID] };
    expect(
      somethingNewFor(CATALOG, {
        area: 'early-learning',
        groups: ['letters'],
        band: 'band-3-5',
        settings: withFoundSightWords,
        progress: progressOf({
          ...readyForBootstrap.activities,
          [READING_GATEWAY_ID]: secureRounds(3, 'band-3-5'),
        }),
      }),
    ).toBeNull();

    // Reaching level 4 securely in sight-words meets the reading readiness rule and unlocks the next reading game.
    const readingReadyProgress = progressOf({
      ...readyForBootstrap.activities,
      [READING_GATEWAY_ID]: secureRounds(READING_READY_LEVEL, 'band-3-5'),
    });
    expect(isReadingReadyForYoungest(readingReadyProgress, withFoundSightWords)).toBe(true);
    expect(
      somethingNewFor(CATALOG, {
        area: 'early-learning',
        groups: ['letters'],
        band: 'band-3-5',
        settings: withFoundSightWords,
        progress: readingReadyProgress,
      })?.id,
    ).toBe('read-and-find-the-picture');
  });

  it('caps offers at one band up, never offering a band-9-12 game to a band-3-5 child', () => {
    const settings = {
      ...settingsDocument.defaults(),
      foundActivities: [READING_GATEWAY_ID, 'read-and-find-the-picture'],
    };
    const progress = progressOf({
      'letter-sounds': secureRounds(5, 'band-3-5'),
      'build-the-word': secureRounds(4, 'band-3-5'),
      [READING_GATEWAY_ID]: secureRounds(4, 'band-3-5'),
      'read-and-find-the-picture': secureRounds(6, 'band-3-5'),
    });
    expect(
      somethingNewFor(CATALOG, {
        area: 'early-learning',
        groups: ['letters'],
        band: 'band-3-5',
        settings,
        progress,
      }),
    ).toBeNull();
  });

  it('never offers safety games, restricted games, hidden games, games without follows, or blocked 3-5 inputs', () => {
    const base = {
      id: 'base-game',
      area: 'toy-desktop' as const,
      order: 1,
      bands: ['band-3-5'] as const,
      kind: 'rounds' as const,
      inputs: ['click'] as const,
      difficulty: { 'band-3-5': { min: 1, max: 3 } },
    };
    const progress = progressOf({ 'base-game': secureRounds(3, 'band-3-5') });
    const baseSettings = settingsDocument.defaults();

    const safetyGame: OfferCandidate = {
      id: 'messages-and-strangers',
      area: 'toy-desktop',
      order: 2,
      bands: ['band-6-8'],
      follows: ['base-game'],
      safety: true,
      kind: 'rounds',
      inputs: ['click'],
      difficulty: { 'band-6-8': { min: 1, max: 3 } },
    };
    const restrictedGame: OfferCandidate = {
      id: 'restricted-game',
      area: 'toy-desktop',
      order: 3,
      bands: ['band-6-8'],
      restrictedTo: 'band-6-8',
      follows: ['base-game'],
      kind: 'rounds',
      inputs: ['click'],
      difficulty: { 'band-6-8': { min: 1, max: 3 } },
    };
    const noFollowsGame: OfferCandidate = {
      id: 'no-follows',
      area: 'toy-desktop',
      order: 4,
      bands: ['band-6-8'],
      kind: 'rounds',
      inputs: ['click'],
      difficulty: { 'band-6-8': { min: 1, max: 3 } },
    };
    const textEntryGame: OfferCandidate = {
      id: 'needs-typing',
      area: 'toy-desktop',
      order: 5,
      bands: ['band-6-8'],
      follows: ['base-game'],
      kind: 'rounds',
      inputs: ['click', 'text-entry'],
      difficulty: { 'band-6-8': { min: 1, max: 3 } },
    };

    expect(
      somethingNewFor([base, safetyGame, restrictedGame, noFollowsGame, textEntryGame], {
        area: 'toy-desktop',
        band: 'band-3-5',
        settings: baseSettings,
        progress,
      }),
    ).toBeNull();

    // Hidden game is never offered, and reach: 'age' suppresses offers.
    expect(
      somethingNewFor(CATALOG, {
        area: 'early-learning',
        groups: ['letters'],
        band: 'band-3-5',
        settings: { ...baseSettings, hiddenActivities: [READING_GATEWAY_ID] },
        progress: progressOf({
          'letter-sounds': secureRounds(5, 'band-3-5'),
          'build-the-word': secureRounds(4, 'band-3-5'),
        }),
      }),
    ).toBeNull();

    expect(
      somethingNewFor(CATALOG, {
        area: 'early-learning',
        groups: ['letters'],
        band: 'band-3-5',
        settings: { ...baseSettings, reach: { ...baseSettings.reach, letters: 'age' } },
        progress: progressOf({
          'letter-sounds': secureRounds(5, 'band-3-5'),
          'build-the-word': secureRounds(4, 'band-3-5'),
        }),
      }),
    ).toBeNull();
  });

  it('uses lastStepSolved (never furthestStep alone) for sequence prerequisites', () => {
    const reachedOnly = progressOf({
      'robot-first-steps': { recentRounds: [], daysPracticed: ['2026-11-10'], furthestStep: 9 },
    });
    expect(isPrerequisiteMet(ROBOT_FIRST, 'band-3-5', reachedOnly)).toBe(false);
    expect(
      somethingNewFor(CATALOG, {
        area: 'robot-painter',
        band: 'band-3-5',
        settings: settingsDocument.defaults(),
        progress: reachedOnly,
      }),
    ).toBeNull();

    // Solved in band-6-8 does not satisfy band-3-5.
    const solvedInOlder = progressOf({
      'robot-first-steps': {
        recentRounds: [],
        daysPracticed: ['2026-11-10'],
        furthestStep: 9,
        lastStepSolved: ['band-6-8'],
      },
    });
    expect(isPrerequisiteMet(ROBOT_FIRST, 'band-3-5', solvedInOlder)).toBe(false);

    // Solved in band-3-5 unlocks robot-patterns.
    const solvedInYoung = progressOf({
      'robot-first-steps': {
        recentRounds: [],
        daysPracticed: ['2026-11-10'],
        furthestStep: 9,
        lastStepSolved: ['band-3-5'],
      },
    });
    expect(
      somethingNewFor(CATALOG, {
        area: 'robot-painter',
        band: 'band-3-5',
        settings: settingsDocument.defaults(),
        progress: solvedInYoung,
      })?.id,
    ).toBe('robot-patterns');
  });
});
