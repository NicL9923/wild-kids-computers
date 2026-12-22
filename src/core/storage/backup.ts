import { z } from 'zod';
import { BridgeError, type DocumentStore, type PictureStore } from '../platform/bridge.ts';
import { MAX_BACKUP_BYTES, MAX_DOCUMENT_BYTES } from '../platform/limits.ts';
import { documentNames, type DocumentName } from '../platform/names.ts';
import { assertStoredPng, documentVersionSchema, safeIdSchema, timestampSchema } from '../platform/validation.ts';
import { parseDocument, type DocumentSpec } from './document.ts';
import { newProfileId } from './ids.ts';
import { localDateKey } from './progress.ts';
import { MAX_PROFILES, profileSchema, progressDocument, settingsDocument, type Profile } from './schemas.ts';
import { MAX_ZIP_ENTRIES, readZip, writeZip, ZIP_END_BYTES, zipEntryBytes, type ZipEntry } from './zip.ts';

/**
 * A whole family in one file: every profile with its settings, progress, activity state, and
 * gallery pictures with their dates. It is a ZIP, so an adult can also open it and look at the
 * pictures. The app settings, with the parent PIN and kiosk lock, belong to the computer and stay
 * out, as do the trash and recently deleted.
 *
 * Restoring checks the whole file before it writes anything, and adds children under new ids, so
 * it never changes a child who is already here.
 */

const FORMAT = 'wild-kids-backup';
const VERSION = 1;
const MANIFEST = 'manifest.json';
const MAX_ACTIVITIES = 500;
const MAX_PICTURES = 20_000;
/** A ZIP's entry limit allows no more pictures than a few megabytes of manifest can list. */
const MAX_MANIFEST_BYTES = 16 * 1024 * 1024;

const manifestSchema = z.strictObject({
  format: z.literal(FORMAT),
  version: z.literal(VERSION),
  appVersion: z.string().max(64),
  createdAt: timestampSchema,
  profiles: z
    .array(
      z.strictObject({
        profile: profileSchema.strict(),
        settings: z.boolean(),
        progress: z.boolean(),
        activities: z.array(safeIdSchema).max(MAX_ACTIVITIES),
        pictures: z.array(z.strictObject({ id: safeIdSchema, updatedAt: timestampSchema })).max(MAX_PICTURES),
      }),
    )
    .max(MAX_PROFILES)
    .refine(
      (list) => new Set(list.map(({ profile }) => profile.id)).size === list.length,
      'profile ids must be unique',
    ),
});

type Manifest = z.infer<typeof manifestSchema>;

/** The part of an activity's state document every version shares. */
const activitySchema = z.object({ version: documentVersionSchema, state: z.json() });

const settingsPath = (pid: string) => `children/${pid}/settings.json`;
const progressPath = (pid: string) => `children/${pid}/progress.json`;
const activityPath = (pid: string, activity: string) => `children/${pid}/activities/${activity}.json`;
const picturePath = (pid: string, id: string) => `children/${pid}/pictures/${id}.png`;
const thumbnailPath = (pid: string, id: string) => `children/${pid}/pictures/${id}.thumb.png`;

/** A file name stem with the local date, such as `Wild Kids backup 2026-12-22`. */
export function datedFileStem(label: string, time: number): string {
  return `${label} ${localDateKey(new Date(time))}`;
}

export interface BackupSource {
  readonly documents: Pick<DocumentStore, 'read' | 'readBackup' | 'activities'>;
  readonly pictures: Pick<PictureStore, 'list' | 'read'>;
}

export interface Backup {
  readonly bytes: Uint8Array;
  /** For bridge.backup.save. */
  readonly fileStem: string;
  /** Damaged documents and pictures that could not go in. */
  readonly leftOut: number;
}

/**
 * A document or picture that cannot be read, such as one that is a link on a desktop. Anything
 * else the platform could not do fails the whole backup.
 */
const isDamaged = (error: unknown): boolean =>
  error instanceof BridgeError && ['too-large', 'not-found', 'io', 'forbidden'].includes(error.code);

/** Whether saved text is a good document of this kind. */
const passes =
  <T>(spec: DocumentSpec<T>) =>
  (text: string): boolean =>
    parseDocument(text, spec).ok;

/**
 * Packs the listed profiles. Call the session's flush() first, so what is still queued is in it.
 * Rejects with `too-large` past MAX_BACKUP_BYTES.
 */
export async function createBackup(
  source: BackupSource,
  family: { profiles: readonly Profile[]; appVersion: string; now: number },
): Promise<Backup> {
  const encoder = new TextEncoder();
  const entries: ZipEntry[] = [];
  // The size of the finished file, headers and names included.
  let size = ZIP_END_BYTES;
  let leftOut = 0;
  const add = (name: string, bytes: Uint8Array) => {
    size += zipEntryBytes(encoder.encode(name).length, bytes.length);
    if (size > MAX_BACKUP_BYTES || entries.length >= MAX_ZIP_ENTRIES - 1) {
      throw new BridgeError('too-large', 'There is too much to fit in one backup.');
    }
    entries.push({ name, bytes });
  };

  /** Adds a document, from its copy when the file is damaged. False when there is none to add. */
  const addDocument = async (name: DocumentName, path: string, isGood: (text: string) => boolean): Promise<boolean> => {
    let found = false;
    for (const read of [source.documents.read, source.documents.readBackup]) {
      let text: string | null;
      try {
        text = await read(name);
      } catch (error) {
        if (!isDamaged(error)) throw error;
        found = true;
        continue;
      }
      if (text === null) continue;
      found = true;
      if (!isGood(text)) continue;
      add(path, encoder.encode(text));
      return true;
    }
    if (found) leftOut += 1;
    return false;
  };
  const profiles: Manifest['profiles'] = [];
  for (const profile of family.profiles) {
    const pid = profile.id;
    const settings = await addDocument(documentNames.settings(pid), settingsPath(pid), passes(settingsDocument));
    const progress = await addDocument(documentNames.progress(pid), progressPath(pid), passes(progressDocument));
    const activities: string[] = [];
    for (const activity of await source.documents.activities(pid)) {
      const name = documentNames.activity(pid, activity);
      if (await addDocument(name, activityPath(pid, activity), isActivityState)) activities.push(activity);
    }
    const pictures: Manifest['profiles'][number]['pictures'] = [];
    for (const { id, updatedAt } of await source.pictures.list(pid, 'gallery')) {
      let png: Uint8Array;
      let thumbnail: Uint8Array;
      try {
        png = await source.pictures.read(pid, id, 'picture');
        thumbnail = await source.pictures.read(pid, id, 'thumbnail');
      } catch (error) {
        if (!isDamaged(error)) throw error;
        leftOut += 1;
        continue;
      }
      add(picturePath(pid, id), png);
      add(thumbnailPath(pid, id), thumbnail);
      pictures.push({ id, updatedAt });
    }
    profiles.push({ profile, settings, progress, activities, pictures });
  }

  const manifest: Manifest = manifestSchema.parse({
    format: FORMAT,
    version: VERSION,
    appVersion: family.appVersion,
    createdAt: family.now,
    profiles,
  });
  add(MANIFEST, encoder.encode(JSON.stringify(manifest)));
  return { bytes: writeZip(entries, family.now), fileStem: datedFileStem('Wild Kids backup', family.now), leftOut };
}

function isActivityState(text: string): boolean {
  if (text.length > MAX_DOCUMENT_BYTES) return false;
  try {
    return activitySchema.safeParse(JSON.parse(text)).success;
  } catch {
    return false;
  }
}

/** Why a file cannot be restored. Nothing has been written when one of these is thrown. */
export type BackupProblem = 'not-a-backup' | 'damaged' | 'newer' | 'too-large';

export class BackupError extends Error {
  override readonly name = 'BackupError';
  readonly problem: BackupProblem;

  constructor(problem: BackupProblem) {
    super(`The backup cannot be restored: ${problem}.`);
    this.problem = problem;
  }
}

interface CheckedChild {
  readonly profile: Profile;
  /** Document text by the kind that names it under the new profile id. */
  readonly documents: ReadonlyArray<{ name: (profileId: string) => DocumentName; text: string }>;
  readonly pictures: ReadonlyArray<{ id: string; updatedAt: number; png: Uint8Array; thumbnail: Uint8Array }>;
}

/** Checks every part of a backup and returns what to write. Throws BackupError. */
function readBackupFile(bytes: Uint8Array): { createdAt: number; children: CheckedChild[] } {
  if (bytes.length > MAX_BACKUP_BYTES) throw new BackupError('too-large');
  const files = readZip(bytes);
  const manifestBytes = files?.get(MANIFEST);
  if (files === null || manifestBytes === undefined) throw new BackupError('not-a-backup');
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const text = (data: Uint8Array) => {
    if (data.length > MAX_DOCUMENT_BYTES) throw new BackupError('damaged');
    try {
      return decoder.decode(data);
    } catch {
      throw new BackupError('damaged');
    }
  };

  // The manifest of a large family outgrows one document, so it has a cap of its own.
  if (manifestBytes.length > MAX_MANIFEST_BYTES) throw new BackupError('damaged');
  let parsed: unknown;
  try {
    parsed = JSON.parse(decoder.decode(manifestBytes));
  } catch {
    throw new BackupError('not-a-backup');
  }
  const header = z.object({ format: z.literal(FORMAT), version: z.int() }).safeParse(parsed);
  if (!header.success) throw new BackupError('not-a-backup');
  if (header.data.version > VERSION) throw new BackupError('newer');
  const manifest = manifestSchema.safeParse(parsed);
  if (!manifest.success) throw new BackupError('damaged');

  const used = new Set([MANIFEST]);
  /** The entry at a path the manifest implies, each exactly once. */
  const take = (path: string): Uint8Array => {
    const data = files.get(path);
    if (data === undefined || used.has(path)) throw new BackupError('damaged');
    used.add(path);
    return data;
  };
  /** A saved document in today's form, or a refusal for one that is newer or bad. */
  const migrated = <T>(data: Uint8Array, spec: DocumentSpec<T>): string => {
    const result = parseDocument(text(data), spec);
    if (!result.ok) throw new BackupError(result.reason === 'future-version' ? 'newer' : 'damaged');
    return JSON.stringify(result.value);
  };
  const picture = (data: Uint8Array, file: 'picture' | 'thumbnail', id: string): Uint8Array => {
    try {
      return assertStoredPng(data, file, id);
    } catch {
      throw new BackupError('damaged');
    }
  };

  const children = manifest.data.profiles.map((entry): CheckedChild => {
    const pid = entry.profile.id;
    const documents: Array<CheckedChild['documents'][number]> = [];
    if (entry.settings) {
      documents.push({ name: documentNames.settings, text: migrated(take(settingsPath(pid)), settingsDocument) });
    }
    if (entry.progress) {
      documents.push({ name: documentNames.progress, text: migrated(take(progressPath(pid)), progressDocument) });
    }
    for (const activity of entry.activities) {
      const state = text(take(activityPath(pid, activity)));
      if (!isActivityState(state)) throw new BackupError('damaged');
      documents.push({ name: (id) => documentNames.activity(id, activity), text: state });
    }
    const ids = new Set<string>();
    const pictures = entry.pictures.map(({ id, updatedAt }) => {
      if (ids.has(id)) throw new BackupError('damaged');
      ids.add(id);
      const png = picture(take(picturePath(pid, id)), 'picture', id);
      const thumbnail = picture(take(thumbnailPath(pid, id)), 'thumbnail', id);
      return { id, updatedAt, png, thumbnail };
    });
    return { profile: entry.profile, documents, pictures };
  });
  if (used.size !== files.size) throw new BackupError('damaged');
  return { createdAt: manifest.data.createdAt, children };
}

/** What a backup holds, for an adult to read before anything is restored. */
export interface BackupContents {
  readonly createdAt: number;
  readonly children: ReadonlyArray<{ readonly profile: Profile; readonly pictures: number }>;
}

/** Checks the whole file as restoring does, and writes nothing. Throws BackupError. */
export function inspectBackup(bytes: Uint8Array): BackupContents {
  const { createdAt, children } = readBackupFile(bytes);
  return { createdAt, children: children.map(({ profile, pictures }) => ({ profile, pictures: pictures.length })) };
}

export interface RestoreTarget {
  readonly documents: Pick<DocumentStore, 'write' | 'removeProfile'>;
  readonly pictures: Pick<PictureStore, 'save'>;
}

export interface RestoreOptions {
  /** How many profiles the list holds now. */
  readonly profileCount: number;
  /** Lists the restored child, such as the session's adoptProfile. */
  readonly addProfile: (
    profileId: string,
    profile: Omit<Profile, 'id'>,
  ) => Promise<{ ok: true; value: Profile } | { ok: false; error: BridgeError }>;
}

export interface RestoreResult {
  /** The children added, in the backup's order. */
  readonly added: readonly Profile[];
  /** Children left in the file because the profile list is full. */
  readonly skipped: number;
  /** Why it stopped early. The child it stopped on was removed again, and `added` stay. */
  readonly failed: BridgeError | null;
}

/**
 * Adds the backup's children. A child is listed only after all of their data is written, so a
 * restore that stops part way never shows a child with half their pictures. Throws BackupError,
 * before writing anything, for a file it cannot restore.
 */
export async function restoreBackup(
  target: RestoreTarget,
  bytes: Uint8Array,
  options: RestoreOptions,
): Promise<RestoreResult> {
  const { children } = readBackupFile(bytes);
  const room = Math.max(MAX_PROFILES - options.profileCount, 0);
  const added: Profile[] = [];
  const skipped = Math.max(children.length - room, 0);
  for (const child of children.slice(0, room)) {
    const id = newProfileId();
    const { id: _, ...profile } = child.profile;
    try {
      for (const document of child.documents) await target.documents.write(document.name(id), document.text);
      for (const picture of child.pictures) await target.pictures.save(id, picture);
      const listed = await options.addProfile(id, profile);
      if (!listed.ok) throw listed.error;
      added.push(listed.value);
    } catch (error) {
      await target.documents.removeProfile(id).catch(() => undefined);
      const failed = error instanceof BridgeError ? error : new BridgeError('io', String(error));
      return { added, skipped, failed };
    }
  }
  return { added, skipped, failed: null };
}
