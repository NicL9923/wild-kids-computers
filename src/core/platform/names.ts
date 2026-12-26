/**
 * Names the renderer may use for saved data, and the only mapping from those names to file
 * locations. Both bridge implementations and the end-to-end fixtures share this file, so a name
 * the renderer can send always maps to the same place, and a name outside these patterns is
 * rejected everywhere.
 */

/** Lowercase letters and digits in hyphen-separated groups, at most 64 characters. */
const SAFE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_ID_LENGTH = 64;

/** A profile, picture, or activity id. Safe as one path segment on every operating system. */
export function isSafeId(value: unknown): value is string {
  return typeof value === 'string' && value.length <= MAX_ID_LENGTH && SAFE_ID.test(value);
}

export type DocumentName =
  | 'app'
  | 'profiles'
  | `profile/${string}/settings`
  | `profile/${string}/progress`
  | `profile/${string}/play`
  | `profile/${string}/activity/${string}`;

export type ParsedDocumentName =
  | { kind: 'app' }
  | { kind: 'profiles' }
  | { kind: 'settings'; profileId: string }
  | { kind: 'progress'; profileId: string }
  | { kind: 'play'; profileId: string }
  | { kind: 'activity'; profileId: string; activityId: string };

export const documentNames = {
  app: 'app',
  profiles: 'profiles',
  settings: (profileId: string): DocumentName => `profile/${requireId(profileId)}/settings`,
  progress: (profileId: string): DocumentName => `profile/${requireId(profileId)}/progress`,
  play: (profileId: string): DocumentName => `profile/${requireId(profileId)}/play`,
  activity: (profileId: string, activityId: string): DocumentName =>
    `profile/${requireId(profileId)}/activity/${requireId(activityId)}`,
} as const;

function requireId(id: string): string {
  if (!isSafeId(id)) throw new TypeError(`Not a safe id: ${JSON.stringify(id)}`);
  return id;
}

/** Returns null for anything that is not exactly one of the fixed patterns. */
export function parseDocumentName(name: unknown): ParsedDocumentName | null {
  if (typeof name !== 'string') return null;
  if (name === 'app') return { kind: 'app' };
  if (name === 'profiles') return { kind: 'profiles' };
  const parts = name.split('/');
  const [head, profileId, kind, activityId] = parts;
  if (head !== 'profile' || !isSafeId(profileId)) return null;
  if (parts.length === 3 && kind === 'settings') return { kind: 'settings', profileId };
  if (parts.length === 3 && kind === 'progress') return { kind: 'progress', profileId };
  if (parts.length === 3 && kind === 'play') return { kind: 'play', profileId };
  if (parts.length === 4 && kind === 'activity' && isSafeId(activityId)) {
    return { kind: 'activity', profileId, activityId };
  }
  return null;
}

export function isDocumentName(name: unknown): name is DocumentName {
  return parseDocumentName(name) !== null;
}

/** Path segments of a document's file, relative to the data root. */
export function documentFileSegments(name: ParsedDocumentName): string[] {
  if (name.kind === 'app' || name.kind === 'profiles') return [`${name.kind}.json`];
  if (name.kind === 'activity') return ['profile', name.profileId, 'activity', `${name.activityId}.json`];
  return ['profile', name.profileId, `${name.kind}.json`];
}

/** Path segments of a profile's directory, which holds its documents and pictures. */
export function profileDirSegments(profileId: string): string[] {
  return ['profile', requireId(profileId)];
}

/** Prefix of every document name belonging to one profile, matching `documentNames`. */
export function profileDocumentPrefix(profileId: string): string {
  return `profile/${requireId(profileId)}/`;
}

/**
 * `trash` holds a child's deletions while Undo is offered. `deleted` is "recently deleted", where
 * purged and replaced pictures wait for an adult, as retention.ts says.
 */
export const PICTURE_PLACES = ['gallery', 'trash', 'deleted'] as const;
export type PicturePlace = (typeof PICTURE_PLACES)[number];

export function isPicturePlace(value: unknown): value is PicturePlace {
  return (PICTURE_PLACES as readonly unknown[]).includes(value);
}

/** Path segments of a profile's gallery, trash, or recently deleted directory. */
export function pictureDirSegments(profileId: string, place: PicturePlace): string[] {
  if (!isPicturePlace(place)) throw new TypeError(`Not a picture place: ${JSON.stringify(place)}`);
  const gallery = [...profileDirSegments(profileId), 'pictures'];
  return place === 'gallery' ? gallery : [...gallery, place];
}

/**
 * Kinds of multi-file saved work a profile owns (a JSON manifest, a thumbnail PNG, and optional
 * PNG assets). Adding a new kind here makes backup, restore, retention, copy, and both bridges
 * handle it uniformly.
 */
export const WORK_KINDS = ['movie', 'book', 'sticker-scene'] as const;
export type WorkKind = (typeof WORK_KINDS)[number];

export function isWorkKind(value: unknown): value is WorkKind {
  return (WORK_KINDS as readonly unknown[]).includes(value);
}

/**
 * `saved` holds the child's saved works. `trash` holds deletions while Undo is offered. `deleted`
 * is "recently deleted", where purged works wait alongside deleted pictures under retention.ts.
 */
export const WORK_PLACES = ['saved', 'trash', 'deleted'] as const;
export type WorkPlace = (typeof WORK_PLACES)[number];

export function isWorkPlace(value: unknown): value is WorkPlace {
  return (WORK_PLACES as readonly unknown[]).includes(value);
}

/** Path segments of a profile's saved, trash, or recently deleted directory for one kind of work. */
export function workDirSegments(profileId: string, kind: WorkKind, place: WorkPlace): string[] {
  if (!isWorkKind(kind)) throw new TypeError(`Not a work kind: ${JSON.stringify(kind)}`);
  if (!isWorkPlace(place)) throw new TypeError(`Not a work place: ${JSON.stringify(place)}`);
  const base = [...profileDirSegments(profileId), 'works', kind];
  return place === 'saved' ? base : [...base, place];
}

/** Path segments of one saved work's directory, which holds data.json, thumb.png, and assets/. */
export function workItemDirSegments(profileId: string, kind: WorkKind, place: WorkPlace, id: string): string[] {
  return [...workDirSegments(profileId, kind, place), requireId(id)];
}

/**
 * Why a document was moved out of the way: it failed a check, a newer version of the app wrote it,
 * or a newer version's file took its place again.
 */
export type SetAsideTag = 'corrupt' | 'replaced' | `newer-v${number}`;

/** The file a document is set aside to. The stamp has no characters Windows forbids. */
export function setAsideFileName(fileName: string, now: number, attempt = 0, tag: SetAsideTag = 'corrupt'): string {
  const stamp = new Date(now).toISOString().replaceAll(/[-:.]/g, '');
  return attempt === 0 ? `${fileName}.${tag}-${stamp}` : `${fileName}.${tag}-${stamp}-${attempt}`;
}

/** The copy of a document as it was last written, for when the file itself goes bad. */
export function lastGoodFileName(fileName: string): string {
  return `${fileName}.last-good`;
}

/**
 * The ids that have a document or its last good copy, sorted, given the names in one place and
 * what follows the id in a document's name. A copy alone still counts: a read brings it back.
 */
export function documentIds(names: readonly string[], suffix: string): string[] {
  const ids = names.flatMap((name) => {
    const document = name.endsWith(lastGoodFileName('')) ? name.slice(0, -lastGoodFileName('').length) : name;
    if (!document.endsWith(suffix)) return [];
    const id = document.slice(0, document.length - suffix.length);
    return isSafeId(id) ? [id] : [];
  });
  return [...new Set(ids)].toSorted();
}

/**
 * Among the names beside a document, the set-aside file a version that reads up to `upTo` takes
 * back: the highest version it can read, then the latest. Null when there is none.
 */
export function newerFileToTakeBack(fileName: string, names: readonly string[], upTo: number): string | null {
  const prefix = `${fileName}.newer-v`;
  let best: { name: string; version: number; stamp: string } | null = null;
  for (const name of names) {
    if (!name.startsWith(prefix)) continue;
    const [, digits, stamp] = /^(\d+)-(.+)$/.exec(name.slice(prefix.length)) ?? [];
    if (digits === undefined || stamp === undefined) continue;
    const version = Number(digits);
    if (version > upTo) continue;
    if (best === null || version > best.version || (version === best.version && stamp > best.stamp)) {
      best = { name, version, stamp };
    }
  }
  return best?.name ?? null;
}

/** The `attempt`th name for a file, so a taken name gets a number instead of being replaced. */
export function numberedFileName(stem: string, attempt: number, extension: string): string {
  return attempt === 1 ? `${stem}.${extension}` : `${stem} (${attempt}).${extension}`;
}

/** A file name stem for an exported picture: letters, digits, spaces, hyphens, underscores. */
const EXPORT_STEM = /^[A-Za-z0-9][A-Za-z0-9 _-]{0,63}$/;

export function isExportFileStem(value: unknown): value is string {
  return typeof value === 'string' && EXPORT_STEM.test(value);
}
