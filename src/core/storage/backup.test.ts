import { afterEach, describe, expect, it, vi } from 'vitest';
import { BridgeError, type SavePictureInput, type SaveWorkInput } from '../platform/bridge.ts';
import type { WorkKind } from '../platform/names.ts';
import type * as Limits from '../platform/limits.ts';
import { MAX_PICTURE_BYTES } from '../platform/limits.ts';
import {
  BackupError,
  createBackup,
  inspectBackup,
  restoreBackup,
  type BackupProblem,
  type RestoreOptions,
} from './backup.ts';
import { MAX_PROFILES, progressDocument, settingsDocument, type Profile } from './schemas.ts';
import { writeZip } from './zip.ts';

/** Lets a test lower the backup cap, so it needs no half a gigabyte of pictures. */
const cap = vi.hoisted(() => ({ bytes: null as number | null }));
vi.mock('../platform/limits.ts', async (original) => {
  const actual = await original<typeof Limits>();
  return {
    ...actual,
    get MAX_BACKUP_BYTES() {
      return cap.bytes ?? actual.MAX_BACKUP_BYTES;
    },
  };
});

/** Real 1x1 PNG bytes so backup PNG decoding checks pass. */
const PNG = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4tYUBAARaAa+SVtFdAAAAAElFTkSuQmCC'),
  (ch) => ch.charCodeAt(0),
);
const SIGNATURE_ONLY = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const ADA: Profile = { id: 'ada', avatarId: 'fox', colorId: 'sky', band: 'band-6-8', name: 'Ada' };
const BO: Profile = { id: 'bo', avatarId: 'owl', colorId: 'fern', band: 'band-3-5' };

const child = (profile: object, parts: object = {}) => ({
  profile,
  settings: false,
  progress: false,
  activities: [],
  pictures: [],
  ...parts,
});

const manifestV2 = (works: unknown[]) =>
  JSON.stringify({
    format: 'wild-kids-backup',
    version: 2,
    appVersion: '0.5.0',
    createdAt: 1_000,
    profiles: [child(ADA, { works })],
  });

const manifest = (profiles: unknown[], header: object = {}) =>
  JSON.stringify({
    format: 'wild-kids-backup',
    version: 1,
    appVersion: '0.4.0',
    createdAt: 1_000,
    profiles,
    ...header,
  });

const bytes = (value: string | Uint8Array) => (typeof value === 'string' ? new TextEncoder().encode(value) : value);

/** A backup file with exactly these entries. */
const archive = (entries: Record<string, string | Uint8Array>) =>
  writeZip(
    Object.entries(entries).map(([name, value]) => ({ name, bytes: bytes(value) })),
    1_000,
  );

const withPicture = child(ADA, { pictures: [{ id: 'sun', updatedAt: 5 }] });
const PICTURE = 'children/ada/pictures/sun.png';
const THUMBNAIL = 'children/ada/pictures/sun.thumb.png';
const SETTINGS = 'children/ada/settings.json';
const goodPicture = { 'manifest.json': manifest([withPicture]), [PICTURE]: PNG, [THUMBNAIL]: PNG };

/** A target that records every write, and a profile list that accepts every child. */
function fakeTarget(options: Partial<RestoreOptions> = {}) {
  const writes: string[] = [];
  const texts: string[] = [];
  const pictures: SavePictureInput[] = [];
  const works: Array<{ kind: WorkKind; input: SaveWorkInput }> = [];
  const removed: string[] = [];
  const target = {
    documents: {
      write: async (name: string, text: string) => {
        writes.push(name);
        texts.push(text);
      },
      removeProfile: async (id: string) => void removed.push(id),
    },
    pictures: {
      save: async (_profileId: string, input: SavePictureInput) => {
        pictures.push(input);
        return { id: input.id ?? 'new', updatedAt: input.updatedAt ?? 0 };
      },
    },
    works: {
      save: async (_profileId: string, kind: WorkKind, input: SaveWorkInput) => {
        works.push({ kind, input });
        return { id: input.id ?? 'new-work', kind, updatedAt: input.updatedAt ?? 0 };
      },
    },
  };
  const all: RestoreOptions = {
    profileCount: 0,
    addProfile: async (id, profile) => ({ ok: true, value: { ...profile, id } }),
    ...options,
  };
  return { writes, texts, pictures, works, removed, restore: (file: Uint8Array) => restoreBackup(target, file, all) };
}

describe('restoreBackup with a file it cannot use', () => {
  const cases: Array<[string, BackupProblem, Uint8Array]> = [
    ['not a ZIP', 'not-a-backup', bytes('hello')],
    ['a ZIP of something else', 'not-a-backup', archive({ 'notes.txt': 'hi' })],
    ['another manifest', 'not-a-backup', archive({ 'manifest.json': '{"name":"app"}' })],
    ['a manifest that is not JSON', 'not-a-backup', archive({ 'manifest.json': '{' })],
    ['a newer backup', 'newer', archive({ 'manifest.json': manifest([], { version: 3 }) })],
    ['an unknown field', 'damaged', archive({ 'manifest.json': manifest([], { extra: 1 }) })],
    ['a path for a profile id', 'damaged', archive({ 'manifest.json': manifest([child({ ...ADA, id: '../x' })]) })],
    [
      'a path for a picture id',
      'damaged',
      archive({ 'manifest.json': manifest([child(ADA, { pictures: [{ id: '../../app', updatedAt: 1 }] })]) }),
    ],
    [
      'too many children',
      'damaged',
      archive({
        'manifest.json': manifest(
          Array.from({ length: MAX_PROFILES + 1 }, (_, index) => child({ ...ADA, id: `p${index}` })),
        ),
      }),
    ],
    ['a file nothing names', 'damaged', archive({ ...goodPicture, 'children/ada/extra.json': '{}' })],
    ['a missing picture', 'damaged', archive({ 'manifest.json': manifest([withPicture]), [THUMBNAIL]: PNG })],
    [
      'a picture listed twice',
      'damaged',
      archive({
        ...goodPicture,
        'manifest.json': manifest([
          child(ADA, {
            pictures: [
              { id: 'sun', updatedAt: 5 },
              { id: 'sun', updatedAt: 5 },
            ],
          }),
        ]),
      }),
    ],
    ['one child twice', 'damaged', archive({ ...goodPicture, 'manifest.json': manifest([withPicture, withPicture]) })],
    ['one child twice with no files', 'damaged', archive({ 'manifest.json': manifest([child(BO), child(BO)]) })],
    [
      'a manifest too large for any family',
      'damaged',
      archive({ 'manifest.json': manifest([child(BO)]) + ' '.repeat(16 * 1024 * 1024) }),
    ],
    [
      'an activity state with a version no platform accepts',
      'damaged',
      archive({
        'manifest.json': manifest([child(ADA, { activities: ['maze'] })]),
        'children/ada/activities/maze.json': '{"version":20261222,"state":{}}',
      }),
    ],
    ['a picture that is not a PNG', 'damaged', archive({ ...goodPicture, [PICTURE]: 'GIF89a' })],
    [
      'a picture over the cap',
      'damaged',
      archive({
        ...goodPicture,
        [PICTURE]: Uint8Array.from({ length: MAX_PICTURE_BYTES + 1 }, (_, index) => PNG[index] ?? 0),
      }),
    ],
    [
      'bad settings',
      'damaged',
      archive({ 'manifest.json': manifest([child(ADA, { settings: true })]), [SETTINGS]: '{"version":1}' }),
    ],
    [
      'settings from a newer app',
      'newer',
      archive({ 'manifest.json': manifest([child(ADA, { settings: true })]), [SETTINGS]: '{"version":9}' }),
    ],
    [
      'an activity state with no state',
      'damaged',
      archive({
        'manifest.json': manifest([child(ADA, { activities: ['maze'] })]),
        'children/ada/activities/maze.json': '{"version":1}',
      }),
    ],
  ];

  it.each(cases)('refuses %s as %s and writes nothing', async (_label, problem, file) => {
    const { writes, pictures, restore } = fakeTarget();
    await expect(restore(file)).rejects.toEqual(new BackupError(problem));
    await expect(restore(file)).rejects.toMatchObject({ problem });
    expect([writes, pictures]).toEqual([[], []]);
  });
});

describe('restoreBackup', () => {
  const family = archive({
    ...goodPicture,
    'manifest.json': manifest([
      child(ADA, { settings: true, progress: true, pictures: [{ id: 'sun', updatedAt: 5 }] }),
      child(BO),
    ]),
    [SETTINGS]: JSON.stringify(settingsDocument.defaults()),
    'children/ada/progress.json': JSON.stringify(progressDocument.defaults()),
  });

  it('adds each child under a new id and keeps picture ids and dates', async () => {
    const { writes, pictures, restore } = fakeTarget();
    const result = await restore(family);
    expect(result).toMatchObject({ skipped: 0, failed: null });
    expect(result.added.map((profile) => profile.name)).toEqual(['Ada', undefined]);
    const [ada, bo] = result.added;
    expect([ada?.id, bo?.id]).not.toContain('ada');
    expect(writes).toEqual([`profile/${ada?.id}/settings`, `profile/${ada?.id}/progress`]);
    expect(pictures).toEqual([{ id: 'sun', updatedAt: 5, png: PNG, thumbnail: PNG }]);
  });

  it('leaves out the children the profile list has no room for', async () => {
    const { restore } = fakeTarget({ profileCount: MAX_PROFILES - 1 });
    const result = await restore(family);
    expect(result.added).toHaveLength(1);
    expect(result.skipped).toBe(1);
  });

  it('removes what it wrote for the child it could not list, and keeps the earlier ones', async () => {
    let listed = 0;
    const full = new BridgeError('storage-full', 'no room');
    const { removed, restore } = fakeTarget({
      addProfile: async (id, profile) =>
        ++listed === 1 ? { ok: true, value: { ...profile, id } } : { ok: false, error: full },
    });
    const result = await restore(family);
    expect(result.added).toHaveLength(1);
    expect(result.failed).toBe(full);
    expect(removed).toHaveLength(1);
    expect(removed).not.toContain(result.added[0]?.id);
  });
});

describe('createBackup at the size cap', () => {
  afterEach(() => {
    cap.bytes = null;
  });

  const source = {
    documents: { read: async () => null, readBackup: async () => null, activities: async () => [] },
    pictures: {
      list: async () => [
        { id: 'sun', updatedAt: 5 },
        { id: 'moon', updatedAt: 6 },
      ],
      read: async () => PNG,
    },
    works: {
      list: async () => ({ items: [], unreadable: 0 }),
      readData: async () => '',
      readThumbnail: async () => PNG,
      listAssets: async () => [],
      readAsset: async () => PNG,
    },
  };
  const family = { profiles: [ADA], appVersion: '0.4.0', now: 1_000 };

  // The names and headers of the file count too: a backup it makes must be one it can open.
  it('makes a file exactly as large as the cap, and refuses one byte over it', async () => {
    const { length } = (await createBackup(source, family)).bytes;

    cap.bytes = length;
    const made = await createBackup(source, family);
    expect(made.bytes).toHaveLength(length);
    expect((await inspectBackup(made.bytes)).children).toHaveLength(1);

    cap.bytes = length - 1;
    await expect(createBackup(source, family)).rejects.toMatchObject({ code: 'too-large' });
  });
});

describe('backup compatibility with v1 and saved works in v2', () => {
  it('restores a v1 (0.4.0) backup cleanly with zero works', async () => {
    const file = archive(goodPicture);
    expect((await inspectBackup(file)).children[0]).toMatchObject({ pictures: 1, works: 0 });
    const target = fakeTarget();
    const result = await target.restore(file);
    expect(result.added).toHaveLength(1);
    expect(target.pictures).toHaveLength(1);
    expect(target.works).toHaveLength(0);
  });

  it.each([
    ['band-9-12', 5, 1],
    ['band-6-8', 5, 5],
    ['band-6-8', 7, 3],
    ['band-3-5', 8, 3],
  ] as const)('moves a 0.4.0 Sentence builder level %i to %i for %s', async (band, from, difficulty) => {
    const target = fakeTarget();
    await target.restore(
      archive({
        'manifest.json': manifest([child({ ...ADA, band }, { progress: true })]),
        'children/ada/progress.json': JSON.stringify({
          version: 1,
          activities: { 'sentence-builder': { recentRounds: [], daysPracticed: [], difficulty: from } },
        }),
      }),
    );
    expect(JSON.parse(target.texts[0] ?? '')).toMatchObject({
      version: 3,
      activities: { 'sentence-builder': { difficulty } },
    });
  });

  it.each([
    ['band-6-8', 6, [3, 6, 5]],
    ['band-9-12', 2, [3, 2, 1]],
  ] as const)(
    'maps each 0.4.0 Sentence builder value independently when restoring a mixed history for %s',
    async (band, difficulty, roundLevels) => {
      const target = fakeTarget();
      await target.restore(
        archive({
          'manifest.json': manifest([child({ ...ADA, band }, { progress: true })]),
          'children/ada/progress.json': JSON.stringify({
            version: 1,
            activities: {
              'sentence-builder': {
                difficulty: 6,
                recentRounds: [
                  { mistakes: 0, hintsUsed: 0, at: 1, level: 7 },
                  { mistakes: 0, hintsUsed: 0, at: 2, level: 6 },
                  { mistakes: 3, hintsUsed: 0, at: 3, level: 5 },
                ],
                daysPracticed: [],
              },
            },
          }),
        }),
      );
      expect(JSON.parse(target.texts[0] ?? '')).toMatchObject({
        version: 3,
        activities: {
          'sentence-builder': {
            difficulty,
            recentRounds: roundLevels.map((level, index) => ({ level, at: index + 1 })),
          },
        },
      });
    },
  );

  it('restores a 0.4.0 backup whose painting is cut off, as 0.4.0 did, instead of refusing the whole family', async () => {
    const target = fakeTarget();
    const result = await target.restore(archive({ ...goodPicture, [PICTURE]: SIGNATURE_ONLY }));
    expect(result.added).toHaveLength(1);
    expect(target.pictures[0]?.png).toEqual(SIGNATURE_ONLY);
  });

  it('round-trips a movie work with its assets in a v2 backup', async () => {
    const movieData = JSON.stringify({ version: 1, kind: 'movie', speed: 'medium', frames: ['f1', 'f2'] });
    const workSource = {
      documents: { read: async () => null, readBackup: async () => null, activities: async () => [] },
      pictures: { list: async () => [], read: async () => PNG },
      works: {
        list: async (_pid: string, kind: WorkKind) => ({
          items: kind === 'movie' ? [{ id: 'm1', kind: 'movie' as const, updatedAt: 42 }] : [],
          unreadable: 0,
        }),
        readData: async () => movieData,
        readThumbnail: async () => PNG,
        listAssets: async () => ['f1', 'f2'],
        readAsset: async () => PNG,
      },
    };
    const made = await createBackup(workSource, { profiles: [ADA], appVersion: '0.5.0', now: 2_000 });
    expect(made.leftOut).toBe(0);
    expect((await inspectBackup(made.bytes)).children[0]).toMatchObject({ pictures: 0, works: 1 });
    const target = fakeTarget();
    const result = await target.restore(made.bytes);
    expect(result.added).toHaveLength(1);
    expect(target.works).toHaveLength(1);
    expect(target.works[0]?.input.data).toBe(movieData);
    expect(Object.keys(target.works[0]?.input.putAssets ?? {}).toSorted()).toEqual(['f1', 'f2']);
  });

  it('omits works with missing assets, extra assets, or signature-only PNGs during export, and counts unreadable listings', async () => {
    const movieData = JSON.stringify({ version: 1, kind: 'movie', speed: 'medium', frames: ['f1', 'f2'] });
    const makeSource = (assetIds: string[], assetBytes: Uint8Array, unreadable = 0) => ({
      documents: { read: async () => null, readBackup: async () => null, activities: async () => [] },
      pictures: { list: async () => [], read: async () => PNG },
      works: {
        list: async (_pid: string, kind: WorkKind) => ({
          items: kind === 'movie' ? [{ id: 'm1', kind: 'movie' as const, updatedAt: 42 }] : [],
          unreadable: kind === 'movie' ? unreadable : 0,
        }),
        readData: async () => movieData,
        readThumbnail: async () => PNG,
        listAssets: async () => assetIds,
        readAsset: async () => assetBytes,
      },
    });
    const missing = await createBackup(makeSource(['f1'], PNG, 2), {
      profiles: [ADA],
      appVersion: '0.5.0',
      now: 2_000,
    });
    expect(missing.leftOut).toBe(3);
    expect((await inspectBackup(missing.bytes)).children[0]?.works).toBe(0);

    const extra = await createBackup(makeSource(['f1', 'f2', 'f3'], PNG), {
      profiles: [ADA],
      appVersion: '0.5.0',
      now: 2_000,
    });
    expect(extra.leftOut).toBe(1);
    expect((await inspectBackup(extra.bytes)).children[0]?.works).toBe(0);

    const sigOnly = await createBackup(makeSource(['f1', 'f2'], SIGNATURE_ONLY), {
      profiles: [ADA],
      appVersion: '0.5.0',
      now: 2_000,
    });
    expect(sigOnly.leftOut).toBe(1);
    expect((await inspectBackup(sigOnly.bytes)).children[0]?.works).toBe(0);
  });

  it('refuses imports with missing work assets, signature-only PNGs, or duplicate page ids before writing', async () => {
    const movieData = JSON.stringify({ version: 1, kind: 'movie', speed: 'medium', frames: ['f1', 'f2'] });

    const missingFrame = archive({
      'manifest.json': manifestV2([{ kind: 'movie', id: 'm1', updatedAt: 1, assets: ['f1'] }]),
      'children/ada/works/movie/m1/data.json': movieData,
      'children/ada/works/movie/m1/thumb.png': PNG,
      'children/ada/works/movie/m1/assets/f1.png': PNG,
    });
    const fakeFrame = archive({
      'manifest.json': manifestV2([{ kind: 'movie', id: 'm1', updatedAt: 1, assets: ['f1', 'f2'] }]),
      'children/ada/works/movie/m1/data.json': movieData,
      'children/ada/works/movie/m1/thumb.png': PNG,
      'children/ada/works/movie/m1/assets/f1.png': SIGNATURE_ONLY,
      'children/ada/works/movie/m1/assets/f2.png': PNG,
    });
    const dupPage = archive({
      'manifest.json': manifestV2([{ kind: 'book', id: 'b1', updatedAt: 1, assets: [] }]),
      'children/ada/works/book/b1/data.json': JSON.stringify({
        version: 1,
        kind: 'book',
        title: 'Bad',
        author: '',
        pages: [
          { id: 'p1', pictureAsset: null, text: 'A' },
          { id: 'p1', pictureAsset: null, text: 'B' },
        ],
      }),
      'children/ada/works/book/b1/thumb.png': PNG,
    });

    for (const file of [missingFrame, fakeFrame, dupPage]) {
      await expect(inspectBackup(file)).rejects.toEqual(new BackupError('damaged'));
      const target = fakeTarget();
      await expect(target.restore(file)).rejects.toEqual(new BackupError('damaged'));
      expect(target.works).toEqual([]);
      expect(target.writes).toEqual([]);
    }
  });

  it('validates restored settings against the profile band, keeps siblings apart, and rejects newer document versions', async () => {
    const young: Profile = { id: 'kid-young', avatarId: 'fox', colorId: 'sky', band: 'band-3-5', name: 'Pip' };
    const teen: Profile = { id: 'kid-teen', avatarId: 'owl', colorId: 'moss', band: 'band-13-17', name: 'Sam' };
    const youngSettings = {
      ...settingsDocument.defaults(),
      shownActivities: ['restricted-older', 'ok-game'],
      foundActivities: ['restricted-older', 'sight-words'],
      openedRestricted: ['anatomy-changes-band-9-12'],
      firstShelf: true,
      hiddenModules: { places: ['paint-studio'] as const, groups: [], topics: [] },
    };
    const teenSettings = {
      ...settingsDocument.defaults(),
      shownActivities: ['restricted-older'],
      openedRestricted: ['anatomy-changes-band-9-12'],
      reach: { ...settingsDocument.defaults().reach, numbers: 'ahead' as const },
    };
    const file = archive({
      'manifest.json': manifest([
        child(young, { settings: true, progress: true }),
        child(teen, { settings: true, progress: true }),
      ]),
      'children/kid-young/settings.json': JSON.stringify(youngSettings),
      'children/kid-young/progress.json': JSON.stringify({
        version: 3,
        activities: {
          'add-and-subtract': {
            difficulty: 5,
            secured: { lookBand: 'band-3-5', level: 4 },
            recentRounds: [{ mistakes: 0, hintsUsed: 0, at: 10, level: 4, lookBand: 'band-3-5' }],
            daysPracticed: ['2026-12-20'],
            missed: [{ key: 'add 2 3', missedOn: '2026-12-19', cleanDays: ['2026-12-20'] }],
          },
        },
      }),
      'children/kid-teen/settings.json': JSON.stringify(teenSettings),
      'children/kid-teen/progress.json': JSON.stringify({
        version: 3,
        activities: {
          'robot-first-steps': {
            recentRounds: [],
            daysPracticed: ['2026-12-21'],
            furthestStep: 9,
            lastStepSolved: ['band-9-12'],
          },
        },
      }),
    });

    const target = fakeTarget({
      activities: [
        {
          id: 'restricted-older',
          area: 'early-learning',
          bands: ['band-9-12'],
          restrictedTo: 'band-9-12',
        },
        { id: 'ok-game', area: 'early-learning', bands: ['band-6-8'] },
      ],
      restrictedLessons: { 'anatomy-changes-band-9-12': 'band-9-12' },
    });
    const result = await target.restore(file);
    expect(result.added).toHaveLength(2);
    expect(result.added[0]?.id).not.toBe(result.added[1]?.id);

    const youngRestored = settingsDocument.schema.parse(JSON.parse(target.texts[0] ?? ''));
    const youngProgressRestored = progressDocument.schema.parse(JSON.parse(target.texts[1] ?? ''));
    const teenRestored = settingsDocument.schema.parse(JSON.parse(target.texts[2] ?? ''));
    const teenProgressRestored = progressDocument.schema.parse(JSON.parse(target.texts[3] ?? ''));

    // Young child's restricted entries were stripped; non-restricted settings and progress survived.
    expect(youngRestored).toMatchObject({
      shownActivities: ['ok-game'],
      foundActivities: ['sight-words'],
      openedRestricted: [],
      firstShelf: true,
      hiddenModules: { places: ['paint-studio'], groups: [], topics: [] },
    });
    expect(youngProgressRestored).toMatchObject({
      version: 3,
      activities: {
        'add-and-subtract': {
          secured: { lookBand: 'band-3-5', level: 4 },
          missed: [{ key: 'add 2 3', missedOn: '2026-12-19', cleanDays: ['2026-12-20'] }],
        },
      },
    });

    // Teen sibling kept their own restricted entries, reach, and progress completely separate.
    expect(teenRestored).toMatchObject({
      shownActivities: ['restricted-older'],
      openedRestricted: ['anatomy-changes-band-9-12'],
      firstShelf: false,
      reach: { numbers: 'ahead' },
    });
    expect(teenProgressRestored).toMatchObject({
      version: 3,
      activities: { 'robot-first-steps': { lastStepSolved: ['band-9-12'] } },
    });

    // Newer document versions are refused with BackupError('newer') before writing anything.
    const newerFile = archive({
      'manifest.json': manifest([child(young, { settings: true })]),
      'children/kid-young/settings.json': JSON.stringify({ ...settingsDocument.defaults(), version: 6 }),
    });
    await expect(inspectBackup(newerFile)).rejects.toEqual(new BackupError('newer'));
  });
});
