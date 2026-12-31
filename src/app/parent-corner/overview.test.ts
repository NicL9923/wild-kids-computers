import { describe, expect, it } from 'vitest';
import type { ActivityProgress, RoundOutcome } from '../../core/storage/schemas.ts';
import { formatTitleList, howItGoes, suggestTogether, summarizeOverview, type LatelyInput } from './overview.ts';

const round = (mistakes = 0, hintsUsed = 0): RoundOutcome => ({ mistakes, hintsUsed, at: 0 });
const played = (...recentRounds: RoundOutcome[]): ActivityProgress => ({
  recentRounds,
  daysPracticed: ['2026-11-14'],
  furthestStep: 0,
  difficulty: 1,
});

describe('how a game is going', () => {
  it('says nothing after only a few rounds', () => {
    expect(howItGoes(played(round(9), round(9)))).toBeNull();
  });

  it('says a child works alone when the latest rounds needed nothing', () => {
    expect(howItGoes(played(round(), round(1), round(), round()))).toBe('often-alone');
  });

  it('says a child still gets help when half the latest rounds had a hint or many misses', () => {
    expect(howItGoes(played(round(), round(), round(0, 1), round(3), round()))).toBeNull();
    expect(howItGoes(played(round(), round(0, 1), round(3), round(4)))).toBe('still-helped');
  });

  it('judges the latest five rounds, not old ones', () => {
    const old = [round(5), round(5), round(5), round(5)];
    expect(howItGoes(played(...old, round(), round(), round(), round(), round()))).toBe('often-alone');
  });
});

describe('plain-sentence overview summary', () => {
  it('groups worked on, came easily, still hard, and grew past band in order', () => {
    const summary = summarizeOverview([
      { id: 'a', title: 'Count the flowers', day: '2026-11-14', going: 'often-alone', grewPastBand: true },
      { id: 'b', title: 'Find the key', day: '2026-11-13', going: 'still-helped', grewPastBand: false },
      { id: 'c', title: 'Color match', day: '2026-11-12', going: null, grewPastBand: false },
      { id: 'd', title: 'Shape sorter', day: '2026-11-11', going: 'often-alone', grewPastBand: false },
    ]);
    expect(summary).toEqual({
      workedOn: ['Count the flowers', 'Find the key', 'Color match'],
      cameEasily: ['Count the flowers', 'Shape sorter'],
      stillHard: ['Find the key'],
      grewPast: ['Count the flowers'],
    });
  });

  it('falls back to recent Field guide lessons when no games have been played yet', () => {
    const summary = summarizeOverview([], ['Five senses', 'Day and night']);
    expect(summary.workedOn).toEqual(['Five senses', 'Day and night']);
    expect(summary.cameEasily).toEqual([]);
    expect(summary.stillHard).toEqual([]);
  });

  it('formats lists naturally in English and Spanish', () => {
    expect(formatTitleList(['Count the flowers', 'Find the key'], 'en')).toBe('Count the flowers and Find the key');
    expect(formatTitleList(['Contar las flores', 'Encuentra la tecla'], 'es-419')).toBe(
      'Contar las flores y Encuentra la tecla',
    );
  });
});

const game = (id: string, day: string, going: ReturnType<typeof howItGoes> = null) => ({ id, day, going });

describe('the one thing to try together', () => {
  const none: LatelyInput = { games: [], pictureDay: null, lesson: null };

  it('offers a first game to a child who has done nothing yet', () => {
    expect(suggestTogether(none)).toEqual({ kind: 'first' });
  });

  it('picks a game that still needs help over anything newer', () => {
    const suggestion = suggestTogether({
      games: [game('new', '2026-11-14'), game('hard', '2026-11-10', 'still-helped')],
      pictureDay: '2026-11-15',
      lesson: null,
    });
    expect(suggestion).toEqual({ kind: 'game', id: 'hard', needsHelp: true });
  });

  it('follows whatever the child did last', () => {
    const games = [game('old', '2026-11-10')];
    const lesson = { title: 'Files', day: '2026-11-12' };
    expect(suggestTogether({ games, pictureDay: '2026-11-11', lesson })).toEqual({ kind: 'lesson', title: 'Files' });
    expect(suggestTogether({ games, pictureDay: '2026-11-13', lesson })).toEqual({ kind: 'picture' });
    expect(suggestTogether({ games, pictureDay: '2026-11-10', lesson: null })).toEqual({
      kind: 'game',
      id: 'old',
      needsHelp: false,
    });
  });

  it('still offers a lesson finished before dates were kept', () => {
    expect(suggestTogether({ ...none, lesson: { title: 'Files', day: null } })).toEqual({
      kind: 'lesson',
      title: 'Files',
    });
  });
});
