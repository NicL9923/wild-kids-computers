import { describe, expect, it } from 'vitest';
import { BridgeError, type SavePictureInput } from '../platform/bridge.ts';
import { MAX_PICTURE_BYTES } from '../platform/limits.ts';
import { BackupError, restoreBackup, type BackupProblem, type RestoreOptions } from './backup.ts';
import { MAX_PROFILES, progressDocument, settingsDocument, type Profile } from './schemas.ts';
import { writeZip } from './zip.ts';

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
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
  const pictures: SavePictureInput[] = [];
  const removed: string[] = [];
  const target = {
    documents: {
      write: async (name: string) => void writes.push(name),
      removeProfile: async (id: string) => void removed.push(id),
    },
    pictures: {
      save: async (_profileId: string, input: SavePictureInput) => {
        pictures.push(input);
        return { id: input.id ?? 'new', updatedAt: input.updatedAt ?? 0 };
      },
    },
  };
  const all: RestoreOptions = {
    profileCount: 0,
    addProfile: async (id, profile) => ({ ok: true, value: { ...profile, id } }),
    ...options,
  };
  return { writes, pictures, removed, restore: (file: Uint8Array) => restoreBackup(target, file, all) };
}

describe('restoreBackup with a file it cannot use', () => {
  const cases: Array<[string, BackupProblem, Uint8Array]> = [
    ['not a ZIP', 'not-a-backup', bytes('hello')],
    ['a ZIP of something else', 'not-a-backup', archive({ 'notes.txt': 'hi' })],
    ['another manifest', 'not-a-backup', archive({ 'manifest.json': '{"name":"app"}' })],
    ['a manifest that is not JSON', 'not-a-backup', archive({ 'manifest.json': '{' })],
    ['a newer backup', 'newer', archive({ 'manifest.json': manifest([], { version: 2 }) })],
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
