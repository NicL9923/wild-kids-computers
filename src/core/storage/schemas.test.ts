import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { parseDocument } from './document.ts';
import {
  activityStateDocument,
  appDocument,
  MAX_DAYS_PRACTICED,
  MAX_PROFILES,
  profilesDocument,
  progressDocument,
  progressDocumentForBand,
  RECENT_ROUNDS,
  settingsDocument,
  type Profile,
} from './schemas.ts';

function issuePaths(schema: z.ZodType, value: unknown): string[] {
  const result = schema.safeParse(value);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));
}

const app = (change: object) => ({ ...appDocument.defaults(), ...change });
const profile = (id: string, change: Partial<Profile> = {}): Profile => ({
  id,
  avatarId: 'fox',
  colorId: 'sky',
  band: 'band-3-5',
  ...change,
});
const profiles = (list: unknown[]) => ({ version: 1, profiles: list });
const settings = (change: object) => ({ ...settingsDocument.defaults(), ...change });
const round = (at: number) => ({ mistakes: 1, hintsUsed: 0, at });
const progress = (activity: object, id = 'pop-the-seed-pods') => ({
  version: 3,
  activities: { [id]: { recentRounds: [], daysPracticed: [], ...activity } },
});

describe('defaults', () => {
  it.each([
    ['app', appDocument],
    ['profiles', profilesDocument],
    ['settings', settingsDocument],
    ['progress', progressDocument],
  ])('the %s defaults pass their own schema', (_name, spec) => {
    expect(spec.schema.safeParse(spec.defaults()).success).toBe(true);
  });

  // docs/decisions.md lists these. The spec requires no session limit and export and print
  // behind the parent gate by default.
  it('gives a new profile the documented settings', () => {
    expect(settingsDocument.defaults()).toEqual({
      version: 5,
      voiceVolume: 1,
      effectsVolume: 0.6,
      muted: false,
      textSize: 'standard',
      letterSpacing: 'standard',
      reducedMotion: 'system',
      sessionLengthMinutes: null,
      outputNeedsParentGate: true,
      captions: false,
      highContrast: false,
      pointerSize: 'normal',
      ignoreExtraClicks: false,
      oneButtonPlay: false,
      oneButtonSpeed: 'medium',
      hiddenActivities: [],
      shownActivities: [],
      reach: {
        letters: 'grow',
        numbers: 'grow',
        'puzzles-and-shapes': 'grow',
        'our-world': 'grow',
        computer: 'grow',
        robot: 'grow',
      },
      hiddenModules: { places: [], groups: [], topics: [] },
      foundActivities: [],
      openedRestricted: [],
      firstShelf: false,
    });
  });

  const v5Defaults = {
    reach: {
      letters: 'grow',
      numbers: 'grow',
      'puzzles-and-shapes': 'grow',
      'our-world': 'grow',
      computer: 'grow',
      robot: 'grow',
    },
    hiddenModules: { places: [], groups: [], topics: [] },
    foundActivities: [],
    openedRestricted: [],
    firstShelf: false,
  } as const;

  it('keeps everything a version 1 settings file saved, migrating through versions 2, 3, and 4 to version 5', () => {
    const {
      captions: _c,
      highContrast: _h,
      pointerSize: _p,
      ignoreExtraClicks: _i,
      oneButtonPlay: _ob,
      oneButtonSpeed: _obs,
      hiddenActivities: _ha,
      shownActivities: _sa,
      reach: _r,
      hiddenModules: _hm,
      foundActivities: _fa,
      openedRestricted: _or,
      firstShelf: _fs,
      ...old
    } = { ...settingsDocument.defaults(), version: 1, muted: true, textSize: 'large' };
    expect(parseDocument(JSON.stringify(old), settingsDocument)).toEqual({
      ok: true,
      migrated: true,
      value: {
        ...old,
        version: 5,
        captions: false,
        highContrast: false,
        pointerSize: 'normal',
        ignoreExtraClicks: false,
        oneButtonPlay: false,
        oneButtonSpeed: 'medium',
        hiddenActivities: [],
        shownActivities: [],
        ...v5Defaults,
      },
    });
  });

  it('keeps everything a version 2 settings file saved with default contrast, steady hands, one-button play, visibility, and v5 fields', () => {
    const {
      highContrast: _h,
      pointerSize: _p,
      ignoreExtraClicks: _i,
      oneButtonPlay: _ob,
      oneButtonSpeed: _obs,
      hiddenActivities: _ha,
      shownActivities: _sa,
      reach: _r,
      hiddenModules: _hm,
      foundActivities: _fa,
      openedRestricted: _or,
      firstShelf: _fs,
      ...old
    } = { ...settingsDocument.defaults(), version: 2, captions: true, textSize: 'larger' };
    expect(parseDocument(JSON.stringify(old), settingsDocument)).toEqual({
      ok: true,
      migrated: true,
      value: {
        ...old,
        version: 5,
        highContrast: false,
        pointerSize: 'normal',
        ignoreExtraClicks: false,
        oneButtonPlay: false,
        oneButtonSpeed: 'medium',
        hiddenActivities: [],
        shownActivities: [],
        ...v5Defaults,
      },
    });
  });

  it('keeps everything a version 3 settings file saved with one-button play turned off and v5 defaults', () => {
    const {
      oneButtonPlay: _ob,
      oneButtonSpeed: _obs,
      reach: _r,
      hiddenModules: _hm,
      foundActivities: _fa,
      openedRestricted: _or,
      firstShelf: _fs,
      ...old
    } = { ...settingsDocument.defaults(), version: 3, highContrast: true, ignoreExtraClicks: true };
    expect(parseDocument(JSON.stringify(old), settingsDocument)).toEqual({
      ok: true,
      migrated: true,
      value: {
        ...old,
        version: 5,
        oneButtonPlay: false,
        oneButtonSpeed: 'medium',
        ...v5Defaults,
      },
    });
  });

  it('migrates version 4 settings to version 5 with reach grow and firstShelf off for existing children', () => {
    const {
      reach: _r,
      hiddenModules: _hm,
      foundActivities: _fa,
      openedRestricted: _or,
      firstShelf: _fs,
      ...old
    } = {
      ...settingsDocument.defaults(),
      version: 4,
      hiddenActivities: ['color-match'],
      shownActivities: ['big-sums'],
    };
    expect(parseDocument(JSON.stringify(old), settingsDocument)).toEqual({
      ok: true,
      migrated: true,
      value: {
        ...old,
        version: 5,
        ...v5Defaults,
      },
    });
  });

  it('reports future-version when opening settings or progress saved by a newer app', () => {
    const futureSettings = parseDocument(
      JSON.stringify({ ...settingsDocument.defaults(), version: 6 }),
      settingsDocument,
    );
    expect(futureSettings).toEqual({ ok: false, reason: 'future-version', detail: 'version 6 is newer than 5' });

    const futureProgress = parseDocument(
      JSON.stringify({ ...progressDocument.defaults(), version: 4 }),
      progressDocument,
    );
    expect(futureProgress).toEqual({ ok: false, reason: 'future-version', detail: 'version 4 is newer than 3' });
  });

  it('keeps every other choice when a hidden module is one only a later release knows', () => {
    const parsed = parseDocument(
      JSON.stringify({
        ...settingsDocument.defaults(),
        captions: true,
        hiddenModules: { places: ['robot-painter', 'moon-base'], groups: ['letters'], topics: ['alchemy'] },
      }),
      settingsDocument,
    );
    expect(parsed).toMatchObject({
      ok: true,
      value: { captions: true, hiddenModules: { places: ['robot-painter'], groups: ['letters'], topics: [] } },
    });
  });

  it('migrates app version 1 to version 2 with English as the default language', () => {
    const old = {
      version: 1,
      firstLaunchDone: true,
      kioskLock: true,
      parentPin: null,
      lastActiveProfileId: 'kid-fox',
    };
    expect(parseDocument(JSON.stringify(old), appDocument)).toEqual({
      ok: true,
      migrated: true,
      value: {
        ...old,
        version: 2,
        language: 'en',
      },
    });
  });

  it('starts at first launch with no lock, PIN, or profile, in English', () => {
    expect(appDocument.defaults()).toEqual({
      version: 2,
      firstLaunchDone: false,
      kioskLock: false,
      parentPin: null,
      lastActiveProfileId: null,
      language: 'en',
    });
  });
});

describe('app schema', () => {
  // 16 salt bytes and 32 hash bytes, the sizes hashParentPin writes.
  const salt = btoa('s'.repeat(16));
  const hash = btoa('h'.repeat(32));
  const pin = { algorithm: 'PBKDF2-SHA256', iterations: 600_000, salt, hash };

  it('accepts a PIN hash record', () => {
    expect(issuePaths(appDocument.schema, app({ parentPin: pin }))).toEqual([]);
  });

  it.each([
    ['a plain PIN instead of a record', { parentPin: '1234' }, 'parentPin'],
    ['a salt that is not base64', { parentPin: { ...pin, salt: 'not base64!' } }, 'parentPin.salt'],
    ['a hash with a bad prefix', { parentPin: { ...pin, hash: `!!${hash.slice(2)}` } }, 'parentPin.hash'],
    // Each of these once passed and then made the gate's PIN check throw.
    ['a one-letter salt', { parentPin: { ...pin, salt: 'a' } }, 'parentPin.salt'],
    ['a one-letter hash', { parentPin: { ...pin, hash: 'a' } }, 'parentPin.hash'],
    ['a salt one byte short', { parentPin: { ...pin, salt: btoa('s'.repeat(15)) } }, 'parentPin.salt'],
    ['a hash one byte long', { parentPin: { ...pin, hash: btoa('h'.repeat(33)) } }, 'parentPin.hash'],
    ['a salt without its padding', { parentPin: { ...pin, salt: salt.replace(/=+$/, '') } }, 'parentPin.salt'],
    // The last letter carries padding bits that must be zero; atob ignores them, btoa never sets them.
    ['a salt with nonzero padding bits', { parentPin: { ...pin, salt: `${salt.slice(0, 21)}B==` } }, 'parentPin.salt'],
    [
      'a hash with a line break',
      { parentPin: { ...pin, hash: `${hash.slice(0, 20)}\n${hash.slice(20)}` } },
      'parentPin.hash',
    ],
    ['too few iterations', { parentPin: { ...pin, iterations: 99_999 } }, 'parentPin.iterations'],
    ['another algorithm', { parentPin: { ...pin, algorithm: 'MD5' } }, 'parentPin.algorithm'],
    ['an unsafe profile id', { lastActiveProfileId: 'A/B' }, 'lastActiveProfileId'],
  ])('rejects %s', (_label, change, path) => {
    expect(issuePaths(appDocument.schema, app(change))).toEqual([path]);
  });
});

describe('profiles schema', () => {
  it('accepts a profile with and without a name, and trims the name', () => {
    const result = profilesDocument.schema.parse(profiles([profile('a'), profile('b', { name: '  Ada ' })]));
    expect(result.profiles.map((p) => p.name)).toEqual([undefined, 'Ada']);
  });

  it.each([
    ['an unknown band', [{ ...profile('a'), band: 'band-1-2' }], 'profiles.0.band'],
    ['a blank name', [profile('a', { name: '   ' })], 'profiles.0.name'],
    ['a name over 40 characters', [profile('a', { name: 'x'.repeat(41) })], 'profiles.0.name'],
    ['an unsafe avatar id', [profile('a', { avatarId: '../fox' })], 'profiles.0.avatarId'],
    ['a missing color', [{ id: 'a', avatarId: 'fox', band: 'band-3-5' }], 'profiles.0.colorId'],
    ['two profiles with one id', [profile('a'), profile('a')], 'profiles'],
  ])('rejects %s', (_label, list, path) => {
    expect(issuePaths(profilesDocument.schema, profiles(list))).toEqual([path]);
  });

  it('allows a 40-character name', () => {
    expect(issuePaths(profilesDocument.schema, profiles([profile('a', { name: 'x'.repeat(40) })]))).toEqual([]);
  });

  it(`allows ${MAX_PROFILES} profiles and rejects one more`, () => {
    const list = Array.from({ length: MAX_PROFILES + 1 }, (_, index) => profile(`p${index}`));
    expect(issuePaths(profilesDocument.schema, profiles(list.slice(0, MAX_PROFILES)))).toEqual([]);
    expect(issuePaths(profilesDocument.schema, profiles(list))).toEqual(['profiles']);
  });
});

describe('settings schema', () => {
  it.each([
    ['silent voice', { voiceVolume: 0 }],
    ['full effects', { effectsVolume: 1 }],
    ['the shortest session', { sessionLengthMinutes: 5 }],
    ['the longest session', { sessionLengthMinutes: 240 }],
  ])('accepts %s', (_label, change) => {
    expect(issuePaths(settingsDocument.schema, settings(change))).toEqual([]);
  });

  it.each([
    ['a volume over 1', { voiceVolume: 1.01 }, 'voiceVolume'],
    ['a negative volume', { effectsVolume: -0.01 }, 'effectsVolume'],
    ['a session under 5 minutes', { sessionLengthMinutes: 4 }, 'sessionLengthMinutes'],
    ['a session over 240 minutes', { sessionLengthMinutes: 241 }, 'sessionLengthMinutes'],
    ['a fractional session', { sessionLengthMinutes: 10.5 }, 'sessionLengthMinutes'],
    ['an unknown text size', { textSize: 'huge' }, 'textSize'],
    ['an unknown letter spacing', { letterSpacing: 'tight' }, 'letterSpacing'],
    ['a reduced motion boolean', { reducedMotion: true }, 'reducedMotion'],
    ['a missing gate setting', { outputNeedsParentGate: undefined }, 'outputNeedsParentGate'],
    ['an unknown pointer size', { pointerSize: 'huge' }, 'pointerSize'],
    ['a highContrast string', { highContrast: 'yes' }, 'highContrast'],
    ['an ignoreExtraClicks string', { ignoreExtraClicks: 'yes' }, 'ignoreExtraClicks'],
    ['a oneButtonPlay string', { oneButtonPlay: 'yes' }, 'oneButtonPlay'],
    ['an unknown oneButtonSpeed', { oneButtonSpeed: 'turbo' }, 'oneButtonSpeed'],
    ['an unsafe hidden activity id', { hiddenActivities: ['../bad'] }, 'hiddenActivities.0'],
    ['an unsafe shown activity id', { shownActivities: ['BAD_ID'] }, 'shownActivities.0'],
  ])('rejects %s', (_label, change, path) => {
    expect(issuePaths(settingsDocument.schema, settings(change))).toEqual([path]);
  });

  it('deduplicates and sorts activity visibility lists', () => {
    const parsed = settingsDocument.schema.parse(
      settings({
        hiddenActivities: ['zoom-explorer', 'knock-knock', 'zoom-explorer'],
        shownActivities: ['typing-course', 'big-letters', 'big-letters'],
      }),
    );
    expect(parsed.hiddenActivities).toEqual(['knock-knock', 'zoom-explorer']);
    expect(parsed.shownActivities).toEqual(['big-letters', 'typing-course']);
  });
});

describe('progress schema', () => {
  it('accepts difficulty at both ends of the scale and a furthest step of zero', () => {
    for (const difficulty of [1, 10]) {
      expect(issuePaths(progressDocument.schema, progress({ difficulty, furthestStep: 0 }))).toEqual([]);
    }
  });

  it.each([
    ['difficulty 0', { difficulty: 0 }, 'activities.pop-the-seed-pods.difficulty'],
    ['difficulty 21', { difficulty: 21 }, 'activities.pop-the-seed-pods.difficulty'],
    ['a negative step', { furthestStep: -1 }, 'activities.pop-the-seed-pods.furthestStep'],
    [
      'negative mistakes',
      { recentRounds: [{ mistakes: -1, hintsUsed: 0, at: 0 }] },
      'activities.pop-the-seed-pods.recentRounds.0.mistakes',
    ],
    [
      'a round without hints',
      { recentRounds: [{ mistakes: 0, at: 0 }] },
      'activities.pop-the-seed-pods.recentRounds.0.hintsUsed',
    ],
    ['a date that does not exist', { daysPracticed: ['2026-02-30'] }, 'activities.pop-the-seed-pods.daysPracticed.0'],
    ['a date without padding', { daysPracticed: ['2026-1-05'] }, 'activities.pop-the-seed-pods.daysPracticed.0'],
    ['month 13', { daysPracticed: ['2026-13-01'] }, 'activities.pop-the-seed-pods.daysPracticed.0'],
    ['April 31', { daysPracticed: ['2026-04-31'] }, 'activities.pop-the-seed-pods.daysPracticed.0'],
    ['day 0', { daysPracticed: ['2026-04-00'] }, 'activities.pop-the-seed-pods.daysPracticed.0'],
    ['text after the date', { daysPracticed: ['2026-11-13x'] }, 'activities.pop-the-seed-pods.daysPracticed.0'],
    ['text before the date', { daysPracticed: ['x2026-11-13'] }, 'activities.pop-the-seed-pods.daysPracticed.0'],
  ])('rejects %s', (_label, activity, path) => {
    expect(issuePaths(progressDocument.schema, progress(activity))).toEqual([path]);
  });

  it.each([
    ['level 0', 0],
    ['level 21', 21],
    ['a fractional level', 2.5],
    ['a text level', 'three'],
  ])('drops %s from a saved round instead of resetting progress', (_label, level) => {
    const parsed = progressDocument.schema.parse(
      progress({ recentRounds: [{ mistakes: 0, hintsUsed: 0, at: 5, level }] }),
    );
    expect(parsed.activities['pop-the-seed-pods']?.recentRounds).toEqual([{ mistakes: 0, hintsUsed: 0, at: 5 }]);
  });

  it('keeps a saved round level at both ends of the scale', () => {
    const rounds = [1, 20].map((level) => ({ mistakes: 0, hintsUsed: 0, at: 5, level }));
    const parsed = progressDocument.schema.parse(progress({ recentRounds: rounds }));
    expect(parsed.activities['pop-the-seed-pods']?.recentRounds.map((r) => r.level)).toEqual([1, 20]);
  });

  it('accepts a leap day', () => {
    expect(issuePaths(progressDocument.schema, progress({ daysPracticed: ['2028-02-29'] }))).toEqual([]);
  });

  it('rejects an activity id that is not kebab-case', () => {
    expect(issuePaths(progressDocument.schema, progress({}, 'Pop_Pods'))).toEqual(['activities.Pop_Pods']);
  });

  it(`keeps the last ${RECENT_ROUNDS} rounds instead of rejecting a long history`, () => {
    const rounds = Array.from({ length: RECENT_ROUNDS + 3 }, (_, index) => round(index));
    const parsed = progressDocument.schema.parse(progress({ recentRounds: rounds }));
    expect(parsed.activities['pop-the-seed-pods']?.recentRounds.map((r) => r.at)).toEqual(
      rounds.slice(3).map((r) => r.at),
    );
  });

  it(`keeps practice days unique, in order, and at most ${MAX_DAYS_PRACTICED}`, () => {
    const start = Date.UTC(2025, 0, 1);
    const days = Array.from({ length: MAX_DAYS_PRACTICED + 2 }, (_, index) =>
      new Date(start + index * 86_400_000).toISOString().slice(0, 10),
    );
    const shuffled = [days[5], ...days.toReversed()];
    const parsed = progressDocument.schema.parse(progress({ daysPracticed: shuffled }));
    expect(parsed.activities['pop-the-seed-pods']?.daysPracticed).toEqual(days.slice(2));
  });

  it('migrates 0.4.0 sentence-builder levels for band-9-12 while preserving band-6-8', () => {
    const oldOlder = JSON.stringify({
      version: 1,
      activities: {
        'sentence-builder': {
          difficulty: 5,
          recentRounds: [{ mistakes: 1, hintsUsed: 0, at: 1, level: 5 }],
          daysPracticed: ['2026-11-01'],
        },
      },
    });
    expect(parseDocument(oldOlder, progressDocumentForBand('band-9-12'))).toEqual({
      ok: true,
      migrated: true,
      value: {
        version: 3,
        activities: {
          'sentence-builder': {
            difficulty: 1,
            recentRounds: [{ mistakes: 1, hintsUsed: 0, at: 1, level: 1 }],
            daysPracticed: ['2026-11-01'],
          },
        },
      },
    });

    // The v1-to-v2 migration keeps the historical v1 cap of 10, so levels above 10 are untouched.
    const aboveV1Cap = JSON.stringify({
      version: 1,
      activities: {
        'sentence-builder': {
          difficulty: 11,
          recentRounds: [{ mistakes: 1, hintsUsed: 0, at: 2, level: 11 }],
          daysPracticed: ['2026-11-01'],
        },
      },
    });
    expect(parseDocument(aboveV1Cap, progressDocument)).toEqual({
      ok: true,
      migrated: true,
      value: {
        version: 3,
        activities: {
          'sentence-builder': {
            difficulty: 11,
            recentRounds: [{ mistakes: 1, hintsUsed: 0, at: 2, level: 11 }],
            daysPracticed: ['2026-11-01'],
          },
        },
      },
    });

    const oldTop = JSON.stringify({
      version: 1,
      activities: {
        'sentence-builder': {
          difficulty: 9,
          recentRounds: [{ mistakes: 0, hintsUsed: 0, at: 2, level: 9 }],
          daysPracticed: ['2026-11-01'],
        },
      },
    });
    expect(parseDocument(oldTop, progressDocument)).toEqual({
      ok: true,
      migrated: true,
      value: {
        version: 3,
        activities: {
          'sentence-builder': {
            difficulty: 4,
            recentRounds: [{ mistakes: 0, hintsUsed: 0, at: 2, level: 4 }],
            daysPracticed: ['2026-11-01'],
            hadCleanRound: true,
          },
        },
      },
    });

    const oldMid: readonly [number, number][] = [
      [5, 1],
      [6, 2],
      [7, 3],
      [8, 3],
      [9, 4],
    ];
    for (const [from, to] of oldMid) {
      const saved = JSON.stringify({
        version: 1,
        activities: { 'sentence-builder': { difficulty: from, recentRounds: [], daysPracticed: [] } },
      });
      const parsed = parseDocument(saved, progressDocumentForBand('band-9-12'));
      expect(parsed.ok && parsed.value.activities['sentence-builder']?.difficulty).toBe(to);
    }

    // band-6-8 keeps its 1..6 levels unchanged, and standalone migration leaves 5..6 alone.
    for (const level of [1, 2, 3, 4, 5, 6]) {
      const saved = JSON.stringify({
        version: 1,
        activities: { 'sentence-builder': { difficulty: level, recentRounds: [], daysPracticed: [] } },
      });
      const forYounger = parseDocument(saved, progressDocumentForBand('band-6-8'));
      expect(forYounger.ok && forYounger.value.activities['sentence-builder']?.difficulty).toBe(level);
      const standalone = parseDocument(saved, progressDocument);
      expect(standalone.ok && standalone.value.activities['sentence-builder']?.difficulty).toBe(level);
    }

    // Level 7 or higher can only come from the older 9-12 bank, whatever the band is now.
    for (const band of ['band-3-5', 'band-6-8', 'band-9-12', undefined] as const) {
      const savedDiff = JSON.stringify({
        version: 1,
        activities: { 'sentence-builder': { difficulty: 7, recentRounds: [], daysPracticed: [] } },
      });
      const parsedDiff = parseDocument(savedDiff, progressDocumentForBand(band));
      expect(parsedDiff.ok && parsedDiff.value.activities['sentence-builder']?.difficulty, String(band)).toBe(3);

      const savedRound = JSON.stringify({
        version: 1,
        activities: {
          'sentence-builder': {
            difficulty: 6,
            recentRounds: [{ mistakes: 0, hintsUsed: 0, at: 3, level: 7 }],
            daysPracticed: [],
          },
        },
      });
      const parsedRound = parseDocument(savedRound, progressDocumentForBand(band));
      expect(parsedRound.ok && parsedRound.value.activities['sentence-builder']?.difficulty, String(band)).toBe(
        band === 'band-9-12' ? 2 : 6,
      );
      expect(
        parsedRound.ok && parsedRound.value.activities['sentence-builder']?.recentRounds[0]?.level,
        String(band),
      ).toBe(3);

      // Mixed histories: saved 5 and 6 stay untouched outside band-9-12 even when level 7 is present.
      const savedMixed = JSON.stringify({
        version: 1,
        activities: {
          'sentence-builder': {
            difficulty: 5,
            recentRounds: [
              { mistakes: 0, hintsUsed: 0, at: 1, level: 7 },
              { mistakes: 0, hintsUsed: 0, at: 2, level: 6 },
              { mistakes: 3, hintsUsed: 0, at: 3, level: 5 },
            ],
            daysPracticed: [],
          },
        },
      });
      const parsedMixed = parseDocument(savedMixed, progressDocumentForBand(band));
      expect(parsedMixed.ok && parsedMixed.value.activities['sentence-builder']?.difficulty, String(band)).toBe(
        band === 'band-9-12' ? 1 : 5,
      );
      expect(
        parsedMixed.ok && parsedMixed.value.activities['sentence-builder']?.recentRounds.map((entry) => entry.level),
        String(band),
      ).toEqual(band === 'band-9-12' ? [3, 2, 1] : [3, 6, 5]);
    }
  });

  it('migrates 0.4.0 typing-course furthestStep 18 to 23 and 19 to 24 once', () => {
    for (const [from, to] of [
      [0, 0],
      [17, 17],
      [18, 23],
      [19, 24],
    ] as const) {
      const saved = JSON.stringify({
        version: 1,
        activities: { 'typing-course': { furthestStep: from, recentRounds: [], daysPracticed: [] } },
      });
      const parsed = parseDocument(saved, progressDocument);
      expect(parsed).toEqual({
        ok: true,
        migrated: true,
        value: {
          version: 3,
          activities: { 'typing-course': { furthestStep: to, recentRounds: [], daysPracticed: [] } },
        },
      });
      // Re-reading a saved v2 file with furthestStep 18 or 19 migrates to v3 without remapping the step again.
      const v2 = JSON.stringify({
        version: 2,
        activities: { 'typing-course': { furthestStep: from, recentRounds: [], daysPracticed: [] } },
      });
      expect(parseDocument(v2, progressDocument)).toEqual({
        ok: true,
        migrated: true,
        value: {
          version: 3,
          activities: { 'typing-course': { furthestStep: from, recentRounds: [], daysPracticed: [] } },
        },
      });
    }
  });

  it('migrates v2 progress to v3: missed keys keep an unknown miss day, old rounds lack lookBand, and lastStepSolved is never guessed', () => {
    const v2 = JSON.stringify({
      version: 2,
      activities: {
        'times-tables': {
          difficulty: 5,
          recentRounds: [{ mistakes: 0, hintsUsed: 0, at: 1000, level: 5, choices: 4 }],
          daysPracticed: ['2026-12-22'],
          missed: ['7x8', '6x9'],
          hadCleanRound: true,
        },
        'robot-first-steps': {
          recentRounds: [],
          daysPracticed: ['2026-12-22'],
          furthestStep: 9,
        },
      },
    });
    expect(parseDocument(v2, progressDocument)).toEqual({
      ok: true,
      migrated: true,
      value: {
        version: 3,
        activities: {
          'times-tables': {
            difficulty: 5,
            recentRounds: [{ mistakes: 0, hintsUsed: 0, at: 1000, level: 5, choices: 4 }],
            daysPracticed: ['2026-12-22'],
            missed: [
              { key: '7x8', missedOn: null, cleanDays: [] },
              { key: '6x9', missedOn: null, cleanDays: [] },
            ],
            hadCleanRound: true,
          },
          'robot-first-steps': {
            recentRounds: [],
            daysPracticed: ['2026-12-22'],
            furthestStep: 9,
          },
        },
      },
    });
  });

  it('sets hadCleanRound during v1 to v2 migration when recentRounds includes a clean round', () => {
    const saved = JSON.stringify({
      version: 1,
      activities: {
        'decimals-on-the-line': {
          difficulty: 6,
          recentRounds: [{ mistakes: 0, hintsUsed: 0, at: 1, level: 6 }],
          daysPracticed: ['2026-11-01'],
        },
      },
    });
    const parsed = parseDocument(saved, progressDocument);
    expect(parsed.ok && parsed.value.activities['decimals-on-the-line']?.hadCleanRound).toBe(true);
  });
});

describe('validation messages', () => {
  // These reach the load result's problem text, which is what a developer reads.
  it.each([
    ['an unsafe id', profilesDocument.schema, profiles([profile('A')]), 'must be a lowercase id'],
    [
      'duplicate profiles',
      profilesDocument.schema,
      profiles([profile('a'), profile('a')]),
      'profile ids must be unique',
    ],
    ['a malformed date', progressDocument.schema, progress({ daysPracticed: ['2026-1-1'] }), 'must be YYYY-MM-DD'],
    [
      'a date that does not exist',
      progressDocument.schema,
      progress({ daysPracticed: ['2026-02-29'] }),
      'must be a date that exists',
    ],
    [
      'a salt that is not base64',
      appDocument.schema,
      {
        ...appDocument.defaults(),
        parentPin: { algorithm: 'PBKDF2-SHA256', iterations: 600_000, salt: '*', hash: btoa('h'.repeat(32)) },
      },
      'must be base64 of 16 bytes',
    ],
  ])('explains %s', (_label, schema, value, message) => {
    const result = schema.safeParse(value);
    expect(result.success ? [] : result.error.issues.map((issue) => issue.message)).toEqual([message]);
  });
});

describe('activity state documents', () => {
  const lessonState = z.object({ furthestLesson: z.int().min(0) });

  it('wraps the state in a versioned envelope and round-trips it', () => {
    const spec = activityStateDocument({ schema: lessonState, defaults: () => ({ furthestLesson: 0 }) });
    expect(spec.defaults()).toEqual({ version: 1, state: { furthestLesson: 0 } });
    const saved = JSON.stringify({ version: 1, state: { furthestLesson: 4 } });
    expect(parseDocument(saved, spec)).toEqual({
      ok: true,
      value: { version: 1, state: { furthestLesson: 4 } },
      migrated: false,
    });
  });

  it('rejects state that fails the activity schema', () => {
    const spec = activityStateDocument({ schema: lessonState, defaults: () => ({ furthestLesson: 0 }) });
    const parsed = parseDocument('{"version":1,"state":{"furthestLesson":-2}}', spec);
    expect(parsed.ok).toBe(false);
    if (parsed.ok) throw new Error('expected invalid');
    expect(parsed.reason).toBe('invalid');
    expect(parsed.detail).toContain('state.furthestLesson');
  });

  it('migrates the state of an older version through the activity migrations', () => {
    const spec = activityStateDocument({
      version: 2,
      schema: lessonState,
      defaults: () => ({ furthestLesson: 0 }),
      migrations: { 1: (state) => ({ furthestLesson: z.object({ lesson: z.int() }).parse(state).lesson }) },
    });
    expect(parseDocument('{"version":1,"state":{"lesson":3}}', spec)).toEqual({
      ok: true,
      value: { version: 2, state: { furthestLesson: 3 } },
      migrated: true,
    });
  });

  it('treats a migration left undefined as a missing link in the chain', () => {
    const spec = activityStateDocument({
      version: 2,
      schema: lessonState,
      defaults: () => ({ furthestLesson: 0 }),
      migrations: { 1: undefined },
    });
    expect(parseDocument('{"version":1,"state":{"furthestLesson":3}}', spec)).toMatchObject({
      ok: false,
      reason: 'no-migration',
    });
  });
});
