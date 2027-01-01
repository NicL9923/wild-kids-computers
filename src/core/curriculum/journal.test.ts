// @vitest-environment node
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import nodePath from 'node:path';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { parseDocument } from '../storage/document.ts';
import {
  completeLesson,
  filterJournalByAccess,
  finishedLessons,
  journalDocument,
  recordWarmupReview,
  saveProjectLink,
  type Journal,
} from './journal.ts';

const parseV2 = (state: unknown) => journalDocument.schema.safeParse({ version: 2, state });
const empty = (): Journal => journalDocument.defaults().state;
const FIXTURES = nodePath.join(import.meta.dirname, '../storage/fixtures');

describe('the field guide journal', () => {
  it('migrates a v1 journal saved before lessons carried a date, keeping all data', () => {
    const released = {
      version: 1,
      state: {
        completed: ['five-senses-band-3-5'],
        confirmed: [],
        pages: { anatomy: { modified: 1797956492372, fills: ['blue'], lines: [] } },
      },
    };
    const parsed = parseDocument(JSON.stringify(released), journalDocument);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.migrated).toBe(true);
    expect(parsed.value).toEqual({
      version: 2,
      state: {
        ...released.state,
        days: {},
        hard: [],
        reviewed: {},
        projects: {},
      },
    });
  });

  it('migrates every saved release fixture journal with nothing lost', () => {
    const versions = readdirSync(FIXTURES, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .toSorted();
    let testedFixtures = 0;
    for (const version of versions) {
      const profileRoot = nodePath.join(FIXTURES, version, 'profile');
      if (!existsSync(profileRoot)) continue;
      for (const profileDir of readdirSync(profileRoot)) {
        const journalPath = nodePath.join(profileRoot, profileDir, 'activity', 'field-guide.json');
        if (!existsSync(journalPath)) continue;
        testedFixtures += 1;
        const rawText = readFileSync(journalPath, 'utf8');
        const rawObj = z.looseObject({ state: z.record(z.string(), z.unknown()) }).parse(JSON.parse(rawText));
        const result = parseDocument(rawText, journalDocument);
        expect(result.ok, `${version}/${profileDir}`).toBe(true);
        if (!result.ok) continue;
        expect(result.value.version).toBe(2);
        expect(result.value.state).toMatchObject(rawObj.state);
        expect(result.value.state.hard).toEqual([]);
        expect(result.value.state.reviewed).toEqual({});
        expect(result.value.state.projects).toEqual({});
      }
    }
    // 0.2.0, 0.3.0, 0.4.0, 0.5.0 each carry a field-guide.json fixture.
    expect(testedFixtures).toBeGreaterThanOrEqual(4);
  });

  it('records each finished lesson once, tracks hard lessons, and updates last day', () => {
    let journal = completeLesson(empty(), 'five-senses-band-3-5', new Date(2026, 11, 1, 9), { hard: true });
    expect(journal.hard).toEqual(['five-senses-band-3-5']);
    journal = completeLesson(journal, 'five-senses-band-3-5', new Date(2026, 11, 3, 23, 59), { hard: false });
    expect(journal.completed).toEqual(['five-senses-band-3-5']);
    expect(journal.days).toEqual({ 'five-senses-band-3-5': '2026-12-03' });
    expect(journal.hard).toEqual([]);
    expect(parseV2(journal).success).toBe(true);
  });

  it('records warm-up review days without letting a backward clock erase a newer review', () => {
    let journal = completeLesson(empty(), 'skeleton-band-6-8', new Date(2026, 10, 1), { hard: true });
    journal = recordWarmupReview(journal, 'skeleton-band-6-8', new Date(2026, 10, 15), { clean: true });
    expect(journal.reviewed['skeleton-band-6-8']).toBe('2026-11-15');
    expect(journal.hard).toEqual([]);

    // Clock jumps backward to Nov 10: keeps Nov 15.
    journal = recordWarmupReview(journal, 'skeleton-band-6-8', new Date(2026, 10, 10), { clean: false });
    expect(journal.reviewed['skeleton-band-6-8']).toBe('2026-11-15');
    expect(journal.hard).toEqual(['skeleton-band-6-8']);
    expect(parseV2(journal).success).toBe(true);
  });

  it('stores and updates project links and sittings without dropping existing workId', () => {
    let journal = saveProjectLink(empty(), 'tiny-business-band-6-8', {
      tool: 'book',
      workId: 'book-42',
      sittingDone: 'plan',
      workedAt: new Date(2026, 11, 1),
    });
    journal = saveProjectLink(journal, 'tiny-business-band-6-8', {
      tool: 'book',
      sittingDone: 'build',
      workedAt: new Date(2026, 11, 2),
    });
    expect(journal.projects['tiny-business-band-6-8']).toEqual({
      tool: 'book',
      workId: 'book-42',
      sittingsDone: ['plan', 'build'],
      lastDay: '2026-12-02',
    });
    expect(parseV2(journal).success).toBe(true);
  });

  it('lists finished lessons for a grown-up, newest first, undated last, and enforces access gate', () => {
    let journal: Journal = { ...empty(), completed: ['beat-band-3-5'] };
    journal = completeLesson(journal, 'count-dollars-band-3-5', new Date(2026, 10, 30));
    journal = completeLesson(journal, 'five-senses-band-3-5', new Date(2026, 11, 2));
    journal = completeLesson(journal, 'growing-at-your-own-pace-band-9-12', new Date(2026, 11, 5));

    // Without access, restricted lesson is excluded.
    expect(finishedLessons(journal)).toEqual([
      { topicTitle: 'Anatomy', lessonTitle: 'Five senses', lastDay: '2026-12-02' },
      { topicTitle: 'Money', lessonTitle: 'Counting dollars', lastDay: '2026-11-30' },
      { topicTitle: 'Music', lessonTitle: 'Find the beat', lastDay: null },
    ]);

    // At ages 9 to 12, once a parent opens it, the restricted lesson is included.
    expect(
      finishedLessons(journal, { band: 'band-9-12', openedRestricted: ['growing-at-your-own-pace-band-9-12'] })[0],
    ).toEqual({
      topicTitle: 'Health',
      lessonTitle: 'Growing at your own pace',
      lastDay: '2026-12-05',
    });

    // Hiding anatomy excludes it from finishedLessons and filterJournalByAccess.
    const filtered = filterJournalByAccess(journal, {
      band: 'band-6-8',
      hiddenModules: { places: [], topics: ['anatomy'] },
    });
    expect(filtered.completed).toEqual(['beat-band-3-5', 'count-dollars-band-3-5']);
    expect(finishedLessons(journal, { band: 'band-6-8', hiddenModules: { places: [], topics: ['anatomy'] } })).toEqual([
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
    ['an unknown hard lesson', { hard: ['unknown'] }, ['hard', 0]],
    ['a reviewed date for an unknown lesson', { reviewed: { unknown: '2026-12-02' } }, ['reviewed', 'unknown']],
    ['a bad reviewed date', { reviewed: { 'beat-band-3-5': 'not-a-day' } }, ['reviewed', 'beat-band-3-5']],
    [
      'a project link with an unknown tool',
      { projects: { 'beat-band-3-5': { tool: 'laser', sittingsDone: [], lastDay: '2026-12-02' } } },
      ['projects', 'beat-band-3-5', 'tool'],
    ],
  ])('rejects %s', (_case, change, path) => {
    const result = parseV2({ ...empty(), ...change });
    expect(result.error?.issues[0]?.path).toEqual(['state', ...path]);
  });
});
