import { describe, expect, it } from 'vitest';
import type { ActivityProgress } from '../core/storage/schemas.ts';
import { playedLately } from './playedLately.ts';

const round = (day: string, at: number): ActivityProgress => ({
  recentRounds: [{ mistakes: 0, hintsUsed: 0, at }],
  daysPracticed: [day],
});

describe('playedLately', () => {
  const ids = ['count', 'sounds', 'jigsaw', 'mazes', 'typing'];

  it('lists the newest first, at most three, and only this list of activities', () => {
    const progress = {
      count: round('2026-11-10', 100),
      sounds: round('2026-11-12', 300),
      jigsaw: round('2026-11-12', 400),
      mazes: round('2026-11-11', 200),
      'another-area': round('2026-11-13', 900),
    };
    expect(playedLately(ids, progress)).toEqual(['jigsaw', 'sounds', 'mazes']);
  });

  it('counts a lesson by its day, since lessons save no time', () => {
    const progress = {
      typing: { recentRounds: [], daysPracticed: ['2026-11-12'], furthestStep: 3 },
      count: round('2026-11-11', 100),
      sounds: round('2026-11-13', 50),
    };
    expect(playedLately(ids, progress)).toEqual(['sounds', 'typing', 'count']);
  });

  it('is empty before anything was played', () => {
    expect(playedLately(ids, {})).toEqual([]);
    expect(playedLately(ids, { count: { recentRounds: [], daysPracticed: [] } })).toEqual([]);
  });
});
