import { describe, expect, it } from 'vitest';
import { localDateKey, recordPracticeDay, recordRound, recordStep } from './progress.ts';
import { progressDocument, RECENT_ROUNDS, type ProgressDocument } from './schemas.ts';

describe('localDateKey', () => {
  // Dates built from local parts, so the expected key holds in UTC and in Asia/Tokyo alike.
  it.each([
    ['a padded month and day', new Date(2026, 0, 5, 12), '2026-01-05'],
    ['the last minute of a local day', new Date(2026, 10, 13, 23, 59, 59), '2026-11-13'],
    ['the first minute of a local day', new Date(2026, 10, 14, 0, 0, 0), '2026-11-14'],
    ['a year under 1000', new Date(999, 11, 31, 12), '0999-12-31'],
  ])('formats %s', (_label, date, expected) => {
    expect(localDateKey(date)).toBe(expected);
  });

  it('follows the local clock, not UTC', () => {
    // 20:00 UTC is already the next day in Tokyo. test:tz runs this east of UTC.
    const date = new Date(Date.UTC(2026, 10, 13, 20));
    const expected = process.env.TZ === 'Asia/Tokyo' ? '2026-11-14' : '2026-11-13';
    expect(localDateKey(date)).toBe(expected);
  });
});

describe('recordRound', () => {
  const finishedAt = new Date(2026, 10, 13, 10, 30);

  it('starts progress for a new activity with the round and the day', () => {
    const next = recordRound(
      progressDocument.defaults(),
      'pop-the-seed-pods',
      { mistakes: 2, hintsUsed: 1 },
      finishedAt,
    );
    expect(next.activities['pop-the-seed-pods']).toEqual({
      recentRounds: [{ mistakes: 2, hintsUsed: 1, at: finishedAt.getTime() }],
      daysPracticed: ['2026-11-13'],
    });
  });

  it('keeps difficulty, counts a day once, and drops the oldest round past the limit', () => {
    const rounds = Array.from({ length: RECENT_ROUNDS }, (_, index) => ({ mistakes: 0, hintsUsed: 0, at: index }));
    const before: ProgressDocument = {
      version: 3,
      activities: { 'pop-the-seed-pods': { difficulty: 4, recentRounds: rounds, daysPracticed: ['2026-11-13'] } },
    };
    const next = recordRound(before, 'pop-the-seed-pods', { mistakes: 1, hintsUsed: 0 }, finishedAt);
    const activity = next.activities['pop-the-seed-pods'];
    expect(activity?.difficulty).toBe(4);
    expect(activity?.daysPracticed).toEqual(['2026-11-13']);
    expect(activity?.recentRounds).toHaveLength(RECENT_ROUNDS);
    expect(activity?.recentRounds.at(0)?.at).toBe(1);
    expect(activity?.recentRounds.at(-1)).toEqual({ mistakes: 1, hintsUsed: 0, at: finishedAt.getTime() });
    // The input is unchanged, so a caller can compare before and after.
    expect(before.activities['pop-the-seed-pods']?.recentRounds).toHaveLength(RECENT_ROUNDS);
  });

  it('leaves other activities alone', () => {
    const before = recordRound(progressDocument.defaults(), 'find-the-key', { mistakes: 0, hintsUsed: 0 }, finishedAt);
    const next = recordRound(before, 'pop-the-seed-pods', { mistakes: 0, hintsUsed: 0 }, finishedAt);
    expect(next.activities['find-the-key']).toBe(before.activities['find-the-key']);
  });

  it('rejects a negative mistake count instead of saving it', () => {
    expect(() =>
      recordRound(progressDocument.defaults(), 'pop-the-seed-pods', { mistakes: -1, hintsUsed: 0 }, finishedAt),
    ).toThrow(/mistakes/);
  });

  it('saves the difficulty the kit computed for the next round', () => {
    const before = recordRound(
      progressDocument.defaults(),
      'find-the-key',
      { mistakes: 0, hintsUsed: 0 },
      finishedAt,
      3,
    );
    const next = recordRound(before, 'find-the-key', { mistakes: 0, hintsUsed: 0 }, finishedAt, 4);
    expect(before.activities['find-the-key']?.difficulty).toBe(3);
    expect(next.activities['find-the-key']?.difficulty).toBe(4);
  });

  it('keeps the level a round was played at', () => {
    const next = recordRound(
      progressDocument.defaults(),
      'find-the-key',
      { mistakes: 0, hintsUsed: 0, level: 3 },
      finishedAt,
      4,
    );
    expect(next.activities['find-the-key']?.recentRounds).toEqual([
      { mistakes: 0, hintsUsed: 0, level: 3, at: finishedAt.getTime() },
    ]);
  });

  it('persists hadCleanRound after the first clean round even after ten non-clean rounds push it out of history', () => {
    let progress = recordRound(
      progressDocument.defaults(),
      'decimals-on-the-line',
      { mistakes: 0, hintsUsed: 0, level: 6 },
      finishedAt,
      6,
    );
    expect(progress.activities['decimals-on-the-line']?.hadCleanRound).toBe(true);
    for (let i = 0; i < RECENT_ROUNDS; i += 1) {
      progress = recordRound(progress, 'decimals-on-the-line', { mistakes: 1, hintsUsed: 0, level: 6 }, finishedAt, 6);
    }
    const activity = progress.activities['decimals-on-the-line'];
    expect(activity?.recentRounds.some((r) => r.mistakes === 0 && r.hintsUsed === 0)).toBe(false);
    expect(activity?.hadCleanRound).toBe(true);
  });

  it('accepts difficulty 20 on the 1 to 20 scale', () => {
    const next = recordRound(
      progressDocument.defaults(),
      'find-the-key',
      { mistakes: 0, hintsUsed: 0 },
      finishedAt,
      20,
    );
    expect(next.activities['find-the-key']?.difficulty).toBe(20);
  });

  it('saves lookBand on each round, the level proved, and missed questions with days', () => {
    const next = recordRound(
      progressDocument.defaults(),
      'add-and-subtract',
      { mistakes: 0, hintsUsed: 0, level: 4, lookBand: 'band-3-5' },
      finishedAt,
      5,
      [{ key: 'add 2 3', missedOn: '2026-11-12', cleanDays: ['2026-11-13'] }],
      { lookBand: 'band-3-5', level: 4 },
    );
    expect(next.activities['add-and-subtract']).toEqual({
      difficulty: 5,
      hadCleanRound: true,
      secured: { lookBand: 'band-3-5', level: 4 },
      missed: [{ key: 'add 2 3', missedOn: '2026-11-12', cleanDays: ['2026-11-13'] }],
      recentRounds: [{ mistakes: 0, hintsUsed: 0, level: 4, lookBand: 'band-3-5', at: finishedAt.getTime() }],
      daysPracticed: ['2026-11-13'],
    });
  });

  it.each([0, 21, 2.5])('rejects difficulty %s outside the 1 to 20 scale', (difficulty) => {
    expect(() =>
      recordRound(progressDocument.defaults(), 'find-the-key', { mistakes: 0, hintsUsed: 0 }, finishedAt, difficulty),
    ).toThrow(/difficulty/);
  });
});

describe('recordStep', () => {
  const finishedAt = new Date(2026, 10, 13, 10, 30);

  it('starts a sequence at the step reached and marks the day', () => {
    const next = recordStep(progressDocument.defaults(), 'typing-course', 1, finishedAt);
    expect(next.activities['typing-course']).toEqual({
      recentRounds: [],
      daysPracticed: ['2026-11-13'],
      furthestStep: 1,
    });
  });

  it('moves the furthest step forward and never back', () => {
    const ahead = recordStep(progressDocument.defaults(), 'typing-course', 5, finishedAt);
    const replayed = recordStep(ahead, 'typing-course', 2, new Date(2026, 10, 14, 9));
    expect(replayed.activities['typing-course']?.furthestStep).toBe(5);
    expect(replayed.activities['typing-course']?.daysPracticed).toEqual(['2026-11-13', '2026-11-14']);
    expect(recordStep(ahead, 'typing-course', 6, finishedAt).activities['typing-course']?.furthestStep).toBe(6);
  });

  it('records lastStepSolved tied to its content band only when explicitly passed', () => {
    const reachedLast = recordStep(progressDocument.defaults(), 'robot-first-steps', 9, finishedAt);
    expect(reachedLast.activities['robot-first-steps']?.lastStepSolved).toBeUndefined();

    const solvedYoung = recordStep(reachedLast, 'robot-first-steps', 9, finishedAt, 'band-3-5');
    expect(solvedYoung.activities['robot-first-steps']?.lastStepSolved).toEqual(['band-3-5']);

    const solvedMid = recordStep(solvedYoung, 'robot-first-steps', 9, finishedAt, 'band-6-8');
    expect(solvedMid.activities['robot-first-steps']?.lastStepSolved).toEqual(['band-3-5', 'band-6-8']);
  });

  it('rejects a negative step instead of saving it', () => {
    expect(() => recordStep(progressDocument.defaults(), 'typing-course', -1, finishedAt)).toThrow(/furthestStep/);
  });

  it.each([
    ['negative step', -1],
    ['fractional step', 2.5],
  ])('rejects a %s even when a furthest step is already saved', (_label, badStep) => {
    const ahead = recordStep(progressDocument.defaults(), 'typing-course', 5, finishedAt);
    expect(() => recordStep(ahead, 'typing-course', badStep, finishedAt)).toThrow(/furthestStep/);
  });

  it.each(['Bad_Id', '../escape', ''])('rejects unsafe activity id %j in recordRound and recordStep', (badId) => {
    expect(() => recordRound(progressDocument.defaults(), badId, { mistakes: 0, hintsUsed: 0 }, finishedAt)).toThrow(
      /activityId/,
    );
    expect(() => recordStep(progressDocument.defaults(), badId, 1, finishedAt)).toThrow(/activityId/);
  });

  it('handles prototype property names that are valid safe ids without colliding with Object.prototype', () => {
    const round = recordRound(progressDocument.defaults(), 'constructor', { mistakes: 0, hintsUsed: 0 }, finishedAt);
    expect(round.activities.constructor).toEqual({
      recentRounds: [{ mistakes: 0, hintsUsed: 0, at: finishedAt.getTime() }],
      daysPracticed: ['2026-11-13'],
      hadCleanRound: true,
    });
    const step = recordStep(progressDocument.defaults(), 'constructor', 2, finishedAt);
    expect(step.activities.constructor).toEqual({
      recentRounds: [],
      daysPracticed: ['2026-11-13'],
      furthestStep: 2,
    });
  });
});

describe('recordPracticeDay', () => {
  const practicedAt = new Date(2026, 10, 13, 10, 30);

  it('records only the day practiced with no level, rounds, or furthest step', () => {
    const next = recordPracticeDay(progressDocument.defaults(), 'robot-free-draw', practicedAt);
    expect(next.activities['robot-free-draw']).toEqual({
      recentRounds: [],
      daysPracticed: ['2026-11-13'],
    });
  });

  it('leaves existing progress intact and returns the same document when the day is already saved', () => {
    const before = recordStep(progressDocument.defaults(), 'typing-course', 2, practicedAt);
    expect(recordPracticeDay(before, 'typing-course', practicedAt)).toBe(before);
    const nextDay = recordPracticeDay(before, 'typing-course', new Date(2026, 10, 14, 9));
    expect(nextDay.activities['typing-course']).toEqual({
      recentRounds: [],
      daysPracticed: ['2026-11-13', '2026-11-14'],
      furthestStep: 2,
    });
  });

  it.each(['Bad_Id', '../escape', ''])('rejects unsafe activity id %j', (badId) => {
    expect(() => recordPracticeDay(progressDocument.defaults(), badId, practicedAt)).toThrow(/activityId/);
  });
});
