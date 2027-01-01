import { describe, expect, it } from 'vitest';
import { asLookBand, type Band } from '../bands.ts';
import type { ActivityProgress } from '../storage/schemas.ts';
import {
  baseContentBand,
  contentBandAt,
  DEFAULT_REACH,
  defaultReachBySubject,
  hasGrownIn,
  securedAfter,
  isSecureAt,
  levelWindow,
  subjectForActivity,
} from './reach.ts';

const DAY_1 = new Date(2026, 10, 10, 10, 0).getTime();
const DAY_2 = new Date(2026, 10, 11, 10, 0).getTime();

function round(
  level: number,
  options: { mistakes?: number; hintsUsed?: number; choices?: number; lookBand?: Band | undefined; at?: number } = {},
) {
  return {
    mistakes: options.mistakes ?? 0,
    hintsUsed: options.hintsUsed ?? 0,
    level,
    at: options.at ?? DAY_1,
    ...(options.choices === undefined ? {} : { choices: options.choices }),
    ...('lookBand' in options
      ? options.lookBand === undefined
        ? {}
        : { lookBand: options.lookBand }
      : { lookBand: 'band-3-5' as const }),
  };
}

function progressWith(
  rounds: ActivityProgress['recentRounds'],
  extra: Partial<ActivityProgress> = {},
): ActivityProgress {
  return {
    recentRounds: rounds,
    daysPracticed: ['2026-11-10', '2026-11-11'],
    ...extra,
  };
}

const CONTINUOUS = {
  id: 'add-and-subtract',
  kind: 'rounds' as const,
  bands: ['band-3-5', 'band-6-8'] as const,
  difficulty: { 'band-3-5': { min: 1, max: 4 }, 'band-6-8': { min: 3, max: 8 } },
};

const PER_BAND = {
  id: 'sentence-builder',
  kind: 'rounds' as const,
  scales: 'per-band' as const,
  bands: ['band-6-8', 'band-9-12'] as const,
  difficulty: { 'band-6-8': { min: 1, max: 6 }, 'band-9-12': { min: 1, max: 4 } },
};

const WITH_PAST = {
  id: 'same-amount',
  kind: 'rounds' as const,
  bands: ['band-9-12'] as const,
  difficulty: { 'band-9-12': { min: 1, max: 6, past: 10 } },
};

const THREE_BANDS = {
  id: 'jigsaw',
  kind: 'rounds' as const,
  bands: ['band-3-5', 'band-6-8', 'band-9-12'] as const,
  difficulty: {
    'band-3-5': { min: 1, max: 4 },
    'band-6-8': { min: 3, max: 7 },
    'band-9-12': { min: 5, max: 10 },
  },
};

/** Five clean rounds at one level across two days. */
const twoDaysAt = (level: number) => [DAY_1, DAY_1, DAY_1, DAY_2, DAY_2].map((at) => round(level, { at }));

describe('subjects and default reach', () => {
  it('defaults every subject to grow', () => {
    expect(DEFAULT_REACH).toBe('grow');
    expect(defaultReachBySubject()).toEqual({
      letters: 'grow',
      numbers: 'grow',
      'puzzles-and-shapes': 'grow',
      'our-world': 'grow',
      computer: 'grow',
      robot: 'grow',
    });
  });

  it('maps every area and early-learning group to its subject, including toy-desktop with computer', () => {
    expect(subjectForActivity({ area: 'early-learning', group: 'letters' })).toBe('letters');
    expect(subjectForActivity({ area: 'early-learning', group: 'numbers' })).toBe('numbers');
    expect(subjectForActivity({ area: 'early-learning', group: 'shapes-and-body' })).toBe('puzzles-and-shapes');
    expect(subjectForActivity({ area: 'early-learning', group: 'puzzles' })).toBe('puzzles-and-shapes');
    expect(subjectForActivity({ area: 'early-learning', group: 'our-world' })).toBe('our-world');
    expect(subjectForActivity({ area: 'computer-skills' })).toBe('computer');
    expect(subjectForActivity({ area: 'toy-desktop' })).toBe('computer');
    expect(subjectForActivity({ area: 'robot-painter' })).toBe('robot');
    expect(subjectForActivity({ area: 'life-prep' })).toBe('our-world');
  });
});

describe('isSecureAt', () => {
  it('requires 5 rounds at L or above with at least 4 clean, no struggle, spanning 2 local days', () => {
    // 4 clean + 1 with 1 mistake across 2 days -> secure.
    const secure = progressWith([
      round(4, { at: DAY_1 }),
      round(4, { at: DAY_1 }),
      round(4, { mistakes: 1, at: DAY_1 }),
      round(4, { at: DAY_2 }),
      round(5, { at: DAY_2 }),
    ]);
    expect(isSecureAt(secure, 4, 'band-3-5')).toBe(true);

    // Only 4 rounds -> not secure.
    expect(isSecureAt(progressWith(secure.recentRounds.slice(1)), 4, 'band-3-5')).toBe(false);

    // All 5 on one calendar day -> not secure.
    const oneDay = progressWith(Array.from({ length: 5 }, (_, i) => round(4, { at: DAY_1 + i * 60_000 })));
    expect(isSecureAt(oneDay, 4, 'band-3-5')).toBe(false);

    // 1 struggle round (3 mistakes) -> not secure even with 4 clean.
    const withStruggle = progressWith([
      round(4, { at: DAY_1 }),
      round(4, { at: DAY_1 }),
      round(4, { mistakes: 3, at: DAY_1 }),
      round(4, { at: DAY_2 }),
      round(4, { at: DAY_2 }),
    ]);
    expect(isSecureAt(withStruggle, 4, 'band-3-5')).toBe(false);

    // 2 non-clean rounds out of 5 -> not secure.
    const twoSlips = progressWith([
      round(4, { mistakes: 1, at: DAY_1 }),
      round(4, { hintsUsed: 1, at: DAY_1 }),
      round(4, { at: DAY_1 }),
      round(4, { at: DAY_2 }),
      round(4, { at: DAY_2 }),
    ]);
    expect(isSecureAt(twoSlips, 4, 'band-3-5')).toBe(false);

    // One round below L -> not secure.
    const belowLevel = progressWith([
      round(3, { at: DAY_1 }),
      round(4, { at: DAY_1 }),
      round(4, { at: DAY_1 }),
      round(4, { at: DAY_2 }),
      round(4, { at: DAY_2 }),
    ]);
    expect(isSecureAt(belowLevel, 4, 'band-3-5')).toBe(false);
  });

  it('uses 7 clean of the last 8 for two-choice rounds', () => {
    const sevenOfEight = progressWith([
      ...Array.from({ length: 4 }, (_, i) => round(4, { choices: 2, at: DAY_1 + i * 1000 })),
      round(4, { choices: 2, mistakes: 1, at: DAY_2 }),
      ...Array.from({ length: 3 }, (_, i) => round(4, { choices: 2, at: DAY_2 + (i + 1) * 1000 })),
    ]);
    expect(isSecureAt(sevenOfEight, 4, 'band-3-5')).toBe(true);

    // Only 5 clean two-choice rounds -> not enough.
    expect(isSecureAt(progressWith(sevenOfEight.recentRounds.slice(-5)), 4, 'band-3-5')).toBe(false);

    // 6 of 8 clean -> not enough.
    const sixOfEight = progressWith([
      ...sevenOfEight.recentRounds.slice(0, 7),
      round(4, { choices: 2, mistakes: 1, at: DAY_2 + 10_000 }),
    ]);
    expect(isSecureAt(sixOfEight, 4, 'band-3-5')).toBe(false);
  });

  it('never counts rounds without a saved lookBand or rounds played in another band', () => {
    const noBand = progressWith([
      round(4, { lookBand: undefined, at: DAY_1 }),
      round(4, { lookBand: undefined, at: DAY_1 }),
      round(4, { lookBand: undefined, at: DAY_1 }),
      round(4, { lookBand: undefined, at: DAY_2 }),
      round(4, { lookBand: undefined, at: DAY_2 }),
    ]);
    expect(isSecureAt(noBand, 4, 'band-3-5')).toBe(false);

    // Played in band-6-8; moving the child down to band-3-5 must not count them.
    const olderBand = progressWith([
      round(4, { lookBand: 'band-6-8', at: DAY_1 }),
      round(4, { lookBand: 'band-6-8', at: DAY_1 }),
      round(4, { lookBand: 'band-6-8', at: DAY_1 }),
      round(4, { lookBand: 'band-6-8', at: DAY_2 }),
      round(4, { lookBand: 'band-6-8', at: DAY_2 }),
    ]);
    expect(isSecureAt(olderBand, 4, 'band-3-5')).toBe(false);
    expect(isSecureAt(olderBand, 4, 'band-6-8')).toBe(true);
  });
});

describe('levelWindow and contentBandAt', () => {
  const secureAt4 = progressWith([
    round(4, { at: DAY_1 }),
    round(4, { at: DAY_1 }),
    round(4, { at: DAY_1 }),
    round(4, { at: DAY_2 }),
    round(4, { at: DAY_2 }),
  ]);

  it('keeps age mode inside the child band and steps back down when switched from grow to age', () => {
    expect(levelWindow(CONTINUOUS, asLookBand('band-3-5'), 'age', secureAt4)).toEqual({ min: 1, max: 4, start: 1 });
    expect(
      levelWindow(CONTINUOUS, asLookBand('band-3-5'), 'age', {
        ...secureAt4,
        difficulty: 7,
        secured: { lookBand: 'band-3-5', level: 4 },
      }),
    ).toEqual({ min: 1, max: 4, start: 4 });
  });

  it('expands max to the next band once secure in grow mode, and at most one band up', () => {
    expect(levelWindow(CONTINUOUS, asLookBand('band-3-5'), 'grow', undefined)).toEqual({ min: 1, max: 4, start: 1 });
    expect(levelWindow(CONTINUOUS, asLookBand('band-3-5'), 'grow', { ...secureAt4, difficulty: 4 })).toEqual({
      min: 1,
      max: 8,
      start: 4,
    });

    // Three-band game: band-3-5 grows into band-6-8 (max 7), never band-9-12 (max 10).
    expect(levelWindow(THREE_BANDS, asLookBand('band-3-5'), 'grow', { ...secureAt4, difficulty: 4 })).toEqual({
      min: 1,
      max: 7,
      start: 4,
    });
  });

  it('opens the window immediately in ahead mode and starts new games at the top of the child band', () => {
    expect(levelWindow(CONTINUOUS, asLookBand('band-3-5'), 'ahead', undefined)).toEqual({ min: 1, max: 8, start: 4 });
  });

  it('does not grow per-band games in place and ignores ahead for them', () => {
    const secureAt6 = progressWith(
      [
        round(6, { lookBand: 'band-6-8', at: DAY_1 }),
        round(6, { lookBand: 'band-6-8', at: DAY_1 }),
        round(6, { lookBand: 'band-6-8', at: DAY_1 }),
        round(6, { lookBand: 'band-6-8', at: DAY_2 }),
        round(6, { lookBand: 'band-6-8', at: DAY_2 }),
      ],
      { secured: { lookBand: 'band-6-8', level: 6 } },
    );
    expect(levelWindow(PER_BAND, asLookBand('band-6-8'), 'grow', secureAt6)).toEqual({ min: 1, max: 6, start: 1 });
    expect(levelWindow(PER_BAND, asLookBand('band-6-8'), 'ahead', undefined)).toEqual({ min: 1, max: 6, start: 1 });
    expect(hasGrownIn(PER_BAND, 'band-6-8', secureAt6)).toBe(false);
  });

  it('makes past reachable only by growth and never changes where a new child starts', () => {
    expect(levelWindow(WITH_PAST, asLookBand('band-9-12'), 'age', undefined)).toEqual({ min: 1, max: 6, start: 3 });
    expect(levelWindow(WITH_PAST, asLookBand('band-9-12'), 'grow', undefined)).toEqual({ min: 1, max: 6, start: 3 });
    expect(levelWindow(WITH_PAST, asLookBand('band-13-17'), 'grow', undefined)).toEqual({ min: 1, max: 6, start: 3 });
    // Even ahead keeps past gated on growth while starting at the top of the base range.
    expect(levelWindow(WITH_PAST, asLookBand('band-9-12'), 'ahead', undefined)).toEqual({ min: 1, max: 6, start: 6 });

    const secureAt6 = progressWith([
      round(6, { lookBand: 'band-9-12', at: DAY_1 }),
      round(6, { lookBand: 'band-9-12', at: DAY_1 }),
      round(6, { lookBand: 'band-9-12', at: DAY_1 }),
      round(6, { lookBand: 'band-9-12', at: DAY_2 }),
      round(6, { lookBand: 'band-9-12', at: DAY_2 }),
    ]);
    expect(levelWindow(WITH_PAST, asLookBand('band-9-12'), 'grow', { ...secureAt6, difficulty: 6 })).toEqual({
      min: 1,
      max: 10,
      start: 6,
    });
    expect(levelWindow(WITH_PAST, asLookBand('band-9-12'), 'age', { ...secureAt6, difficulty: 8 })).toEqual({
      min: 1,
      max: 6,
      start: 6,
    });
  });

  it('counts a saved proof only in the look band it was proved in', () => {
    const grownInOlder = progressWith([], { difficulty: 7, secured: { lookBand: 'band-6-8', level: 8 } });
    expect(levelWindow(CONTINUOUS, asLookBand('band-3-5'), 'grow', grownInOlder)).toEqual({ min: 1, max: 4, start: 4 });

    const grownInYoung = progressWith([], { difficulty: 6, secured: { lookBand: 'band-3-5', level: 4 } });
    expect(levelWindow(CONTINUOUS, asLookBand('band-3-5'), 'grow', grownInYoung)).toEqual({ min: 1, max: 8, start: 6 });
  });

  it('keeps what two days proved when a whole session then fills the recent rounds', () => {
    let progress = progressWith([
      round(4, { at: DAY_1 }),
      round(4, { at: DAY_1 }),
      round(4, { at: DAY_1 }),
      round(4, { at: DAY_2 }),
    ]);
    expect(isSecureAt(progress, 4, 'band-3-5')).toBe(false);
    // Six more rounds on the second day: the last ten no longer matter, the last five share one day.
    for (let played = 0; played < 6; played += 1) {
      const next = { ...progress, recentRounds: [...progress.recentRounds, round(4, { at: DAY_2 })] };
      const secured = securedAfter(next, 'band-3-5');
      progress = { ...next, ...(secured === undefined ? {} : { secured }) };
    }
    expect(progress.secured).toEqual({ lookBand: 'band-3-5', level: 4 });
    expect(isSecureAt({ recentRounds: progress.recentRounds }, 4, 'band-3-5')).toBe(false);
    expect(isSecureAt(progress, 4, 'band-3-5')).toBe(true);
    expect(isSecureAt(progress, 5, 'band-3-5')).toBe(false);
    expect(isSecureAt(progress, 4, 'band-6-8')).toBe(false);
  });

  it('raises the saved proof and never lowers it', () => {
    const saved = { lookBand: 'band-3-5', level: 4 } as const;
    expect(securedAfter({ recentRounds: twoDaysAt(6), secured: saved }, 'band-3-5')).toEqual({ ...saved, level: 6 });
    expect(securedAfter({ recentRounds: twoDaysAt(2), secured: saved }, 'band-3-5')).toEqual(saved);
  });

  it('computes contentBandAt cleanly across normal, grown, past, and per-band levels', () => {
    expect(contentBandAt(CONTINUOUS, asLookBand('band-3-5'), 4)).toBe('band-3-5');
    expect(contentBandAt(CONTINUOUS, asLookBand('band-3-5'), 5)).toBe('band-6-8');
    expect(contentBandAt(PER_BAND, asLookBand('band-6-8'), 6)).toBe('band-6-8');
    expect(contentBandAt(WITH_PAST, asLookBand('band-9-12'), 9)).toBe('band-9-12');
    expect(contentBandAt(WITH_PAST, asLookBand('band-13-17'), 9)).toBe('band-9-12');
    expect(baseContentBand(['band-9-12'], 'band-13-17')).toBe('band-9-12');
  });
});
