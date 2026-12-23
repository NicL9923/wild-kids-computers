import { describe, expect, it } from 'vitest';
import { completeLesson, finishedLessons, journalDocument, type Journal } from './journal.ts';

const parse = (state: unknown) => journalDocument.schema.safeParse({ version: 1, state });
const empty = (): Journal => journalDocument.defaults().state;

describe('the field guide journal', () => {
  it('loads a journal saved before lessons carried a date', () => {
    const released = {
      completed: ['five-senses-band-3-5'],
      confirmed: [],
      pages: { anatomy: { modified: 1797956492372, fills: ['blue'], lines: [] } },
    };
    expect(parse(released).data?.state).toEqual({ ...released, days: {} });
  });

  it('records each finished lesson once, with the child’s newest day for it', () => {
    let journal = completeLesson(empty(), 'five-senses-band-3-5', new Date(2026, 11, 1, 9));
    journal = completeLesson(journal, 'five-senses-band-3-5', new Date(2026, 11, 3, 23, 59));
    expect(journal.completed).toEqual(['five-senses-band-3-5']);
    expect(journal.days).toEqual({ 'five-senses-band-3-5': '2026-12-03' });
    expect(parse(journal).success).toBe(true);
  });

  it('lists finished lessons for a grown-up, newest first, undated last', () => {
    let journal: Journal = { ...empty(), completed: ['beat-band-3-5'] };
    journal = completeLesson(journal, 'count-dollars-band-3-5', new Date(2026, 10, 30));
    journal = completeLesson(journal, 'five-senses-band-3-5', new Date(2026, 11, 2));
    expect(finishedLessons(journal)).toEqual([
      { topicTitle: 'Anatomy', lessonTitle: 'Five senses', lastDay: '2026-12-02' },
      { topicTitle: 'Money', lessonTitle: 'Counting dollars', lastDay: '2026-11-30' },
      { topicTitle: 'Music', lessonTitle: 'Find the beat', lastDay: null },
    ]);
  });

  it.each([
    ['an unknown page', { pages: { foreign: { modified: 0, fills: [], lines: [] } } }, ['pages', 'foreign']],
    [
      'a color outside the palette',
      { pages: { anatomy: { modified: 0, fills: ['url'], lines: [] } } },
      ['pages', 'anatomy', 'fills', 0],
    ],
    ['an unknown lesson', { completed: ['unknown'] }, ['completed', 0]],
    ['a sign-off without the lesson', { confirmed: ['beat-band-3-5'] }, []],
    ['a date for an unknown lesson', { days: { unknown: '2026-12-02' } }, ['days', 'unknown']],
    ['a date that is not a day', { days: { 'beat-band-3-5': 'yesterday' } }, ['days', 'beat-band-3-5']],
  ])('rejects %s', (_case, change, path) => {
    const result = parse({ ...empty(), ...change });
    expect(result.error?.issues[0]?.path).toEqual(['state', ...path]);
  });
});
