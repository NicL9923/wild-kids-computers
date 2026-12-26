import { randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, mkdir, open, readdir as readdirUnchecked, realpath, rm as rmUnchecked, utimes } from 'node:fs/promises';
import path from 'node:path';
import {
  BridgeError,
  comparePictureSummaries,
  type DocumentStore,
  type PictureFile,
  type PictureStore,
  type PictureSummary,
  type SavePictureInput,
  type SaveWorkInput,
  type WorkStore,
  type WorkSummary,
  compareWorkSummaries,
} from '../../src/core/platform/bridge.ts';
import { MAX_DOCUMENT_BYTES } from '../../src/core/platform/limits.ts';
import {
  documentFileSegments,
  documentIds,
  isSafeId,
  lastGoodFileName,
  newerFileToTakeBack,
  parseDocumentName,
  PICTURE_PLACES,
  pictureDirSegments,
  profileDirSegments,
  setAsideFileName,
  WORK_KINDS,
  WORK_PLACES,
  workDirSegments,
  workItemDirSegments,
  type DocumentName,
  type PicturePlace,
  type SetAsideTag,
  type WorkKind,
  type WorkPlace,
} from '../../src/core/platform/names.ts';
import { expiredDeletions, keepsReplacedVersion } from '../../src/core/platform/retention.ts';
import {
  assertStoredPng,
  assertStoredWorkAsset,
  assertStoredWorkData,
  pictureByteLimit,
  requireCopyId,
  requireDocumentText,
  requireDocumentVersion,
  requirePictureFile,
  requirePicturePlace,
  requireSafeId,
  requireSavePictureInput,
  requireSaveWorkInput,
  requireWorkKind,
  requireWorkPlace,
} from '../../src/core/platform/validation.ts';
import { errorCode, KeyedQueue, renameWithRetry, writeFileAtomic, type PathCheck } from './atomicWrite.ts';

export interface FileStoreOptions {
  now?: () => number;
  newId?: () => string;
  /** The size cap of one profile's recently deleted pictures. A test lowers it. */
  maxDeletedBytes?: number;
}

const PICTURE_SUFFIX = '.png';
const THUMBNAIL_SUFFIX = '.thumb.png';
/** Beside a recently deleted picture: when it was deleted, in milliseconds since the epoch. */
const DELETED_SUFFIX = '.deleted';
/** A complete new file waiting to replace the file named before this suffix. */
const STAGED_SUFFIX = '.staged';
/** What writeFileAtomic leaves behind when the app stops during a write. */
const TEMPORARY_SUFFIX = '.tmp';
const WORK_DATA_FILE = 'data.json';
const WORK_THUMB_FILE = 'thumb.png';
const WORK_ASSETS_DIR = 'assets';

async function sizeOf(file: string): Promise<number> {
  const info = await fileInfo(file);
  return info?.isFile() === true ? info.size : 0;
}

/**
 * Documents and pictures as files under one root directory. Every path comes from
 * src/core/platform/names.ts and passes a final check that it stays inside the root, so no
 * argument from the renderer is ever used as a path. Nothing below the root may be a link:
 * the renderer cannot make one, but another program or a restored backup can, and following
 * it would read or overwrite a file outside the data directory.
 *
 * Every read, write, rename, and removal goes through `io`, which confirms the folder still
 * resolves to its place under the root right before the call. A program that swaps a checked
 * folder for a link between that check and the call can still win; see "Storage" in
 * docs/decisions.md for why that gap stays open.
 */
export function createFileStore(rootDir: string, options: FileStoreOptions = {}) {
  const root = path.resolve(rootDir);
  const now = options.now ?? Date.now;
  const newId = options.newId ?? randomUUID;
  const queue = new KeyedQueue();
  /** Profiles whose picture folder has had leftovers from an interrupted save cleared. */
  const recovered = new Set<string>();
  /** Pictures read in full since their last save, as `<profile>/<picture>`. See keepsReplacedVersion. */
  const opened = new Set<string>();
  /** Where the root really is, fixed at the first check so a later swap of the root shows too. */
  let realRoot: string | undefined;

  /**
   * Refuses when `dir` (or its nearest existing ancestor when `dir` does not exist yet) resolves
   * anywhere but its own place under the root, which means a folder on its way became a link.
   */
  async function confirmDir(dir: string): Promise<void> {
    let current = dir;
    for (;;) {
      let actual: string;
      try {
        actual = await realpath(current);
      } catch (error) {
        if (errorCode(error) !== 'ENOENT') throw error;
        if (current === root) return;
        const parent = path.dirname(current);
        if (parent === current) return;
        current = parent;
        continue;
      }
      realRoot ??= await realpath(root);
      const expected = current === root ? realRoot : path.join(realRoot, path.relative(root, current));
      if (actual !== expected) throw linkError();
      return;
    }
  }

  const confirmParent: PathCheck = (file) => confirmDir(path.dirname(file));

  /** The only file system calls that read or change the data, each after `confirmDir`. */
  const io: CheckedIo = {
    async write(file, data) {
      await writeFileAtomic(file, data, confirmParent);
      await syncDirectory(path.dirname(file));
    },
    rename: (from, to) => renameWithRetry(from, to, confirmParent),
    async remove(file, { recursive = false } = {}) {
      await confirmParent(file);
      await rmUnchecked(file, { recursive, force: true });
    },
    async list(dir) {
      await confirmDir(dir);
      return readdirUnchecked(dir);
    },
    async read(file, max, label) {
      await confirmParent(file);
      return readCappedUnchecked(file, max, label);
    },
    async setTime(file, ms) {
      await confirmParent(file);
      const date = new Date(ms);
      await utimes(file, date, date);
    },
  };

  function inside(segments: string[]): string {
    const resolved = path.resolve(root, ...segments);
    if (!resolved.startsWith(root + path.sep)) {
      throw new BridgeError('invalid-argument', 'The path leaves the data directory.');
    }
    return resolved;
  }

  /**
   * Resolves to `target` when no existing part of it below the root is a link, so its real
   * location is the one its name says. Parts that do not exist yet are fine: the store makes
   * them as plain directories and files. libuv reports a Windows junction as a link too.
   */
  async function unlinked(target: string): Promise<string> {
    let current = root;
    for (const part of path.relative(root, target).split(path.sep)) {
      current = path.join(current, part);
      const info = await fileInfo(current);
      if (info === null) break;
      if (info.isSymbolicLink()) throw linkError();
    }
    return target;
  }

  /**
   * The file of a document. Synchronous, so a read or write joins its file's queue in call order;
   * the link check runs inside the queued operation.
   */
  function documentPath(name: DocumentName): string {
    const parsed = parseDocumentName(name);
    if (parsed === null) throw new BridgeError('invalid-argument', `Unknown document name ${JSON.stringify(name)}.`);
    return inside(documentFileSegments(parsed));
  }

  function pictureDirName(profileId: string, place: PicturePlace): string {
    return inside(pictureDirSegments(requireSafeId(profileId, 'profileId'), requirePicturePlace(place)));
  }

  async function pictureFiles(
    profileId: string,
    place: PicturePlace,
    id: string,
  ): Promise<Record<PictureFile, string>> {
    const dir = pictureDirName(profileId, place);
    requireSafeId(id, 'id');
    const files = {
      picture: path.join(dir, `${id}${PICTURE_SUFFIX}`),
      thumbnail: path.join(dir, `${id}${THUMBNAIL_SUFFIX}`),
    };
    await Promise.all([unlinked(files.picture), unlinked(files.thumbnail)]);
    return files;
  }

  async function requirePicture(profileId: string, place: PicturePlace, id: string) {
    const files = await pictureFiles(profileId, place, id);
    if ((await fileInfo(files.picture)) === null) {
      throw new BridgeError('not-found', `No picture ${id} in the ${place}.`);
    }
    return files;
  }

  async function holds(profileId: string, place: PicturePlace, id: string): Promise<boolean> {
    return (await fileInfo((await pictureFiles(profileId, place, id)).picture)) !== null;
  }

  /** Refuses an id whose picture was deleted, so no save or copy puts a second one beside it. */
  async function refuseDeleted(profileId: string, id: string): Promise<void> {
    if (await holds(profileId, 'trash', id)) throw new BridgeError('not-found', `Picture ${id} is in the trash.`);
    if (await holds(profileId, 'deleted', id)) throw new BridgeError('not-found', `Picture ${id} was deleted.`);
  }

  /** The file holding when a recently deleted picture was deleted. */
  async function deletionStamp(profileId: string, id: string): Promise<string> {
    return unlinked(path.join(pictureDirName(profileId, 'deleted'), `${requireSafeId(id, 'id')}${DELETED_SUFFIX}`));
  }

  /** Removes a plain file. Anything else under the name, such as a link, stays where it is. */
  async function removeFile(file: string): Promise<void> {
    if (await isPlainFile(file)) await io.remove(file);
  }

  async function writeDeletionStamp(profileId: string, id: string): Promise<number> {
    const at = now();
    await io.write(await deletionStamp(profileId, id), String(at));
    return at;
  }

  /** A stamp that is missing or unreadable counts from now, so nothing is destroyed early. */
  async function readDeletionStamp(profileId: string, id: string): Promise<number> {
    const stamp = path.join(pictureDirName(profileId, 'deleted'), `${id}${DELETED_SUFFIX}`);
    // Nothing is read or written through a link: it stays, and the picture counts from now.
    if ((await fileInfo(stamp))?.isSymbolicLink() === true) return now();
    try {
      const bytes = await io.read(await deletionStamp(profileId, id), 32, 'deletion date');
      const at = Number(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length).toString('utf8'));
      if (Number.isSafeInteger(at) && at > 0) return at;
    } catch (error) {
      if (errorCode(error) !== 'ENOENT' && !(error instanceof BridgeError && error.code === 'too-large')) throw error;
    }
    return writeDeletionStamp(profileId, id);
  }

  /**
   * Destroys recently deleted pictures and works that are past their age or over the shared
   * per-profile size cap, and returns the surviving pictures and works. This and removeProfile are
   * the only places a picture or saved work is destroyed.
   */
  async function pruneDeletedAll(profileId: string): Promise<{
    pictures: PictureSummary[];
    works: Map<WorkKind, WorkSummary[]>;
  }> {
    const picDir = await unlinked(pictureDirName(profileId, 'deleted'));
    const fileOf = (id: string, suffix: string) => path.join(picDir, `${id}${suffix}`);
    type Entry =
      | { key: string; tag: 'picture'; summary: PictureSummary & { deletedAt: number }; bytes: number }
      | { key: string; tag: 'work'; kind: WorkKind; summary: WorkSummary & { deletedAt: number }; bytes: number };
    const entries: Entry[] = [];
    for (const id of pictureIdsOf(await listOrEmpty(picDir))) {
      const picture = await listed(fileOf(id, PICTURE_SUFFIX), id);
      if (picture === null) continue;
      entries.push({
        key: `p:${id}`,
        tag: 'picture',
        summary: { ...picture, deletedAt: await readDeletionStamp(profileId, id) },
        bytes: (await sizeOf(fileOf(id, PICTURE_SUFFIX))) + (await sizeOf(fileOf(id, THUMBNAIL_SUFFIX))),
      });
    }
    for (const kind of WORK_KINDS) {
      const dir = await unlinked(workDirName(profileId, kind, 'deleted'));
      for (const id of await listWorkIds(dir)) {
        const work = await listedWork(profileId, kind, 'deleted', id);
        if (work === null) continue;
        entries.push({
          key: `w:${kind}:${id}`,
          tag: 'work',
          kind,
          summary: { ...work, deletedAt: await readWorkDeletionStamp(profileId, kind, id) },
          bytes: await sizeOfWork(workItemDir(profileId, kind, 'deleted', id)),
        });
      }
    }
    const expired = new Set(
      expiredDeletions(
        entries.map((entry) => ({ id: entry.key, deletedAt: entry.summary.deletedAt, bytes: entry.bytes })),
        now(),
        options.maxDeletedBytes,
      ),
    );
    const pictures: PictureSummary[] = [];
    const works = new Map<WorkKind, WorkSummary[]>(WORK_KINDS.map((kind) => [kind, []]));
    for (const entry of entries) {
      if (expired.has(entry.key)) {
        if (entry.tag === 'picture') {
          for (const suffix of [THUMBNAIL_SUFFIX, PICTURE_SUFFIX, DELETED_SUFFIX]) {
            await removeFile(fileOf(entry.summary.id, suffix));
          }
        } else {
          await io.remove(await unlinked(workItemDir(profileId, entry.kind, 'deleted', entry.summary.id)), {
            recursive: true,
          });
          await removeFile(
            path.join(workDirName(profileId, entry.kind, 'deleted'), `${entry.summary.id}${DELETED_SUFFIX}`),
          );
        }
        continue;
      }
      if (entry.tag === 'picture') {
        pictures.push({
          id: entry.summary.id,
          updatedAt: entry.summary.updatedAt,
          deletedAt: entry.summary.deletedAt,
        });
      } else {
        works.get(entry.kind)?.push({
          id: entry.summary.id,
          kind: entry.kind,
          updatedAt: entry.summary.updatedAt,
          deletedAt: entry.summary.deletedAt,
        });
      }
    }
    return { pictures, works };
  }

  async function pruneDeleted(profileId: string): Promise<PictureSummary[]> {
    return (await pruneDeletedAll(profileId)).pictures;
  }

  function workDirName(profileId: string, kind: WorkKind, place: WorkPlace): string {
    return inside(
      workDirSegments(requireSafeId(profileId, 'profileId'), requireWorkKind(kind), requireWorkPlace(place)),
    );
  }

  function workItemDir(profileId: string, kind: WorkKind, place: WorkPlace, id: string): string {
    return inside(
      workItemDirSegments(
        requireSafeId(profileId, 'profileId'),
        requireWorkKind(kind),
        requireWorkPlace(place),
        requireSafeId(id, 'id'),
      ),
    );
  }

  async function workPaths(profileId: string, kind: WorkKind, place: WorkPlace, id: string) {
    const dir = workItemDir(profileId, kind, place, id);
    const paths = {
      dir,
      data: path.join(dir, WORK_DATA_FILE),
      thumbnail: path.join(dir, WORK_THUMB_FILE),
      assetsDir: path.join(dir, WORK_ASSETS_DIR),
    };
    await unlinked(paths.data);
    await unlinked(paths.thumbnail);
    await unlinked(paths.assetsDir);
    return paths;
  }

  async function listWorkIds(dir: string): Promise<string[]> {
    const names = await listOrEmpty(dir);
    const ids: string[] = [];
    for (const name of names) {
      if (!isSafeId(name)) continue;
      if ((await fileInfo(path.join(dir, name)))?.isDirectory() === true) ids.push(name);
    }
    return ids;
  }

  async function listedWork(
    profileId: string,
    kind: WorkKind,
    place: WorkPlace,
    id: string,
  ): Promise<WorkSummary | null> {
    const dataFile = path.join(workItemDir(profileId, kind, place, id), WORK_DATA_FILE);
    const info = await fileInfo(dataFile);
    return info?.isFile() === true ? { id, kind, updatedAt: Math.floor(info.mtimeMs) } : null;
  }

  async function sizeOfWork(dir: string): Promise<number> {
    let total = (await sizeOf(path.join(dir, WORK_DATA_FILE))) + (await sizeOf(path.join(dir, WORK_THUMB_FILE)));
    const assetsDir = path.join(dir, WORK_ASSETS_DIR);
    for (const name of await listOrEmpty(assetsDir)) {
      if (name.endsWith(PICTURE_SUFFIX)) total += await sizeOf(path.join(assetsDir, name));
    }
    return total;
  }

  async function workDeletionStamp(profileId: string, kind: WorkKind, id: string): Promise<string> {
    return unlinked(path.join(workDirName(profileId, kind, 'deleted'), `${requireSafeId(id, 'id')}${DELETED_SUFFIX}`));
  }

  async function writeWorkDeletionStamp(profileId: string, kind: WorkKind, id: string): Promise<number> {
    const at = now();
    await io.write(await workDeletionStamp(profileId, kind, id), String(at));
    return at;
  }

  async function readWorkDeletionStamp(profileId: string, kind: WorkKind, id: string): Promise<number> {
    const stamp = path.join(workDirName(profileId, kind, 'deleted'), `${id}${DELETED_SUFFIX}`);
    if ((await fileInfo(stamp))?.isSymbolicLink() === true) return now();
    try {
      const bytes = await io.read(await workDeletionStamp(profileId, kind, id), 32, 'deletion date');
      const at = Number(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length).toString('utf8'));
      if (Number.isSafeInteger(at) && at > 0) return at;
    } catch (error) {
      if (errorCode(error) !== 'ENOENT' && !(error instanceof BridgeError && error.code === 'too-large')) throw error;
    }
    return writeWorkDeletionStamp(profileId, kind, id);
  }

  async function refuseDeletedWork(profileId: string, kind: WorkKind, id: string): Promise<void> {
    if ((await fileInfo(workItemDir(profileId, kind, 'trash', id))) !== null) {
      throw new BridgeError('not-found', `Work ${id} is in the trash.`);
    }
    if ((await fileInfo(workItemDir(profileId, kind, 'deleted', id))) !== null) {
      throw new BridgeError('not-found', `Work ${id} was deleted.`);
    }
  }

  async function requireWork(profileId: string, kind: WorkKind, place: WorkPlace, id: string) {
    const paths = await workPaths(profileId, kind, place, id);
    if ((await fileInfo(paths.data)) === null) {
      throw new BridgeError('not-found', `No ${kind} ${id} in ${place}.`);
    }
    return paths;
  }

  async function recoverWorkFolder(dir: string): Promise<void> {
    const names = await listOrEmpty(dir);
    for (const name of names) {
      if (name.endsWith(TEMPORARY_SUFFIX)) await removeFile(path.join(dir, name));
    }
    const assetsDir = path.join(dir, WORK_ASSETS_DIR);
    const assetNames = await listOrEmpty(assetsDir);
    for (const name of assetNames) {
      if (name.endsWith(TEMPORARY_SUFFIX)) await removeFile(path.join(assetsDir, name));
    }
    const dataStaged = path.join(dir, WORK_DATA_FILE + STAGED_SUFFIX);
    const thumbStaged = path.join(dir, WORK_THUMB_FILE + STAGED_SUFFIX);
    const hasDataStaged = (await fileInfo(dataStaged))?.isFile() === true;
    const stagedAssets = (await listOrEmpty(assetsDir)).filter((name) => name.endsWith(PICTURE_SUFFIX + STAGED_SUFFIX));
    if (hasDataStaged) {
      // Uncommitted save: discard staged files, newest manifest never landed.
      for (const name of stagedAssets) await removeFile(path.join(assetsDir, name));
      await removeFile(thumbStaged);
      await removeFile(dataStaged);
    } else {
      // Committed save: rename any remaining staged thumbnail or assets into place.
      if ((await fileInfo(thumbStaged))?.isFile() === true) {
        await io.rename(thumbStaged, path.join(dir, WORK_THUMB_FILE));
      }
      for (const name of stagedAssets) {
        const finalName = name.slice(0, -STAGED_SUFFIX.length);
        await io.rename(path.join(assetsDir, name), path.join(assetsDir, finalName));
      }
    }
  }

  async function recoverWorks(profileId: string): Promise<void> {
    for (const kind of WORK_KINDS) {
      for (const place of WORK_PLACES) {
        const dir = await unlinked(workDirName(profileId, kind, place));
        const ids = await listWorkIds(dir);
        for (const id of ids) {
          await recoverWorkFolder(path.join(dir, id));
        }
        if (place === 'deleted') {
          const live = new Set(ids);
          for (const name of await listOrEmpty(dir)) {
            if (name.endsWith(DELETED_SUFFIX) && !live.has(name.slice(0, -DELETED_SUFFIX.length))) {
              await removeFile(path.join(dir, name));
            }
          }
        }
      }
    }
  }

  async function moveWork(profileId: string, kind: WorkKind, id: string, from: WorkPlace, to: WorkPlace) {
    const source = await requireWork(profileId, kind, from, id);
    const target = await workPaths(profileId, kind, to, id);
    if ((await fileInfo(target.dir)) !== null) {
      throw new BridgeError('io', `Work ${id} already exists in ${to}.`);
    }
    const targetParent = path.dirname(target.dir);
    await confirmDir(targetParent);
    await mkdir(targetParent, { recursive: true });
    await io.rename(source.dir, target.dir);
    await syncDirectory(targetParent);
    await syncDirectory(path.dirname(source.dir));
    return target;
  }

  async function listWorkAssetsIn(assetsDir: string): Promise<string[]> {
    const names = await listOrEmpty(assetsDir);
    return names
      .filter((name) => name.endsWith(PICTURE_SUFFIX))
      .map((name) => name.slice(0, -PICTURE_SUFFIX.length))
      .filter((id) => isSafeId(id))
      .toSorted();
  }

  /**
   * Before a save overwrites a gallery picture, puts a copy of the old one in recently deleted
   * when keepsReplacedVersion says so. A failure here never blocks the save, because the
   * child's newest work matters most.
   */
  async function keepReplacedVersion(profileId: string, id: string, png: Uint8Array): Promise<void> {
    try {
      const files = await pictureFiles(profileId, 'gallery', id);
      const info = await fileInfo(files.picture);
      if (info === null) return;
      const before = await io.read(files.picture, pictureByteLimit('picture'), 'saved picture');
      if (!keepsReplacedVersion({ opened: opened.has(`${profileId}/${id}`), before, after: png })) return;
      const versionId = newId();
      const target = await pictureFiles(profileId, 'deleted', versionId);
      await writeDeletionStamp(profileId, versionId);
      try {
        const thumbnail = await io.read(files.thumbnail, pictureByteLimit('thumbnail'), 'saved thumbnail');
        await io.write(target.thumbnail, thumbnail);
      } catch (error) {
        if (errorCode(error) !== 'ENOENT') throw error;
      }
      await io.write(target.picture, before);
      await io.setTime(target.picture, info.mtimeMs);
      await pruneDeleted(profileId);
    } catch (error) {
      console.error('The replaced version of a picture could not be kept.', errorCode(error));
    }
  }

  async function move(profileId: string, id: string, from: PicturePlace, to: PicturePlace): Promise<string> {
    const source = await requirePicture(profileId, from, id);
    const target = await pictureFiles(profileId, to, id);
    if ((await fileInfo(target.picture)) !== null) {
      throw new BridgeError('io', `Picture ${id} already exists in the ${to}.`);
    }
    const targetDir = path.dirname(target.picture);
    await confirmDir(targetDir);
    await mkdir(targetDir, { recursive: true });
    // Thumbnail first: a picture file without its thumbnail still lists, the reverse does not.
    let thumbnailMoved = false;
    try {
      await io.rename(source.thumbnail, target.thumbnail);
      thumbnailMoved = true;
    } catch (error) {
      if (errorCode(error) !== 'ENOENT') throw error;
    }
    try {
      await io.rename(source.picture, target.picture);
    } catch (error) {
      if (thumbnailMoved) {
        await io.rename(target.thumbnail, source.thumbnail).catch(() => undefined);
      }
      throw error;
    }
    await syncDirectory(targetDir);
    await syncDirectory(path.dirname(source.picture));
    return target.picture;
  }

  async function listOrEmpty(dir: string): Promise<string[]> {
    try {
      return await io.list(dir);
    } catch (error) {
      if (errorCode(error) !== 'ENOENT') throw error;
      return [];
    }
  }

  /**
   * Clears what an interrupted save, copy, or move left in a profile's picture folders: a staged
   * thumbnail whose picture already committed is renamed into place, staged files of a save that
   * never reached its commit are removed, and so are temporary files. A thumbnail or deletion date
   * without its picture moves to the folder that has the picture, or is removed. Also destroys the
   * deleted pictures whose time is up. Runs inside the gallery queue, so no save or move of this
   * process is in flight.
   */
  async function recoverPictures(profileId: string): Promise<void> {
    if (recovered.has(profileId)) return;
    const folders: PictureFolder[] = [];
    for (const place of PICTURE_PLACES) {
      const dir = await unlinked(pictureDirName(profileId, place));
      // Recovery changes only plain files. A link another program left stays as it is, so it
      // never stops the child's other pictures from working.
      const names = new Set<string>();
      const others = new Set<string>();
      for (const name of await listOrEmpty(dir)) {
        ((await isPlainFile(path.join(dir, name))) ? names : others).add(name);
      }
      for (const name of names) {
        if (!name.endsWith(TEMPORARY_SUFFIX)) continue;
        await io.remove(path.join(dir, name));
        names.delete(name);
      }
      folders.push({ place, dir, names, others, changed: false });
    }
    const gallery = folders[0];
    if (gallery !== undefined) await finishStagedSaves(gallery);
    await reconcileThumbnails(io, folders);
    for (const folder of folders) {
      if (folder.changed) await syncDirectory(folder.dir);
    }
    const deleted = folders.find((folder) => folder.place === 'deleted');
    if (deleted !== undefined) {
      const pictureIds = pictureIdsOf([...deleted.names, ...deleted.others]);
      for (const name of deleted.names) {
        if (name.endsWith(DELETED_SUFFIX) && !pictureIds.has(name.slice(0, -DELETED_SUFFIX.length))) {
          await io.remove(path.join(deleted.dir, name));
        }
      }
    }
    await recoverWorks(profileId);
    await pruneDeletedAll(profileId);
    recovered.add(profileId);
  }

  async function finishStagedSaves({ dir, names, others }: PictureFolder): Promise<void> {
    for (const name of names) {
      if (!name.endsWith(PICTURE_SUFFIX + STAGED_SUFFIX) || name.endsWith(THUMBNAIL_SUFFIX + STAGED_SUFFIX)) continue;
      const id = name.slice(0, -(PICTURE_SUFFIX + STAGED_SUFFIX).length);
      const stagedThumb = `${id}${THUMBNAIL_SUFFIX}${STAGED_SUFFIX}`;
      await discardStaged(io, { picture: path.join(dir, name), thumbnail: path.join(dir, stagedThumb) });
      names.delete(name);
      names.delete(stagedThumb);
    }
    for (const name of names) {
      const finalName = name.slice(0, -STAGED_SUFFIX.length);
      if (!name.endsWith(THUMBNAIL_SUFFIX + STAGED_SUFFIX) || others.has(finalName)) continue;
      await io.rename(path.join(dir, name), path.join(dir, finalName));
      names.delete(name);
      names.add(finalName);
    }
  }

  /** Runs a picture operation in the profile's queue, after recovery, and recovers again after a failure. */
  async function inPictureQueue<T>(profileId: string, operation: () => Promise<T>): Promise<T> {
    return queue.run(pictureDirName(profileId, 'gallery'), async () => {
      await recoverPictures(profileId);
      try {
        return await operation();
      } catch (error) {
        recovered.delete(profileId);
        throw error;
      }
    });
  }

  /** A document file's text, or null when it does not exist. */
  async function readText(file: string, label: string): Promise<string | null> {
    await unlinked(file);
    const info = await fileInfo(file);
    if (info === null) return null;
    if (info.size > MAX_DOCUMENT_BYTES) {
      throw new BridgeError('too-large', `The ${label} is over ${MAX_DOCUMENT_BYTES} bytes.`);
    }
    // The file can grow between the size check and the read, so the read is capped as well.
    const bytes = await io.read(file, MAX_DOCUMENT_BYTES, label);
    return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length).toString('utf8');
  }

  /** Moves a document file to a set-aside name beside it that is not taken yet. */
  async function moveAside(file: string, tag: SetAsideTag): Promise<boolean> {
    if ((await fileInfo(await unlinked(file))) === null) return false;
    const stamp = now();
    const beside = (attempt: number) =>
      path.join(path.dirname(file), setAsideFileName(path.basename(file), stamp, attempt, tag));
    let attempt = 0;
    while ((await fileInfo(beside(attempt))) !== null) attempt += 1;
    await io.rename(file, beside(attempt));
    return true;
  }

  /** Puts back a set-aside newer file this version can now read, keeping what it replaces. */
  async function takeBackNewer(file: string, upTo: number): Promise<void> {
    const dir = await unlinked(path.dirname(file));
    if ((await fileInfo(dir)) === null) return;
    const newer = newerFileToTakeBack(path.basename(file), await io.list(dir), upTo);
    if (newer === null) return;
    const source = await unlinked(path.join(dir, newer));
    await moveAside(file, 'replaced');
    await io.rename(source, file);
  }

  const documents: DocumentStore = {
    async read(name, upTo) {
      const file = documentPath(name);
      const version = requireDocumentVersion(upTo);
      // In the file's queue, so a read never passes a write called before it, even one the
      // renderer stopped waiting for.
      return queue.run(file, async () => {
        if (version !== undefined) await takeBackNewer(file, version);
        return readText(file, `saved ${name} document`);
      });
    },

    async write(name, text) {
      const file = documentPath(name);
      const checked = requireDocumentText(name, text);
      await queue.run(file, async () => {
        await io.write(await unlinked(file), checked);
        try {
          await io.write(await unlinked(lastGoodFileName(file)), checked);
        } catch (error) {
          // The document itself is saved. Only the spare is missing.
          console.error(`Could not keep a copy of ${name}.`, errorCode(error));
        }
      });
    },

    async readBackup(name) {
      const file = documentPath(name);
      return queue.run(file, async () => readText(lastGoodFileName(file), `copy of ${name}`));
    },

    async setAside(name, newerVersion) {
      const file = documentPath(name);
      const version = requireDocumentVersion(newerVersion);
      return queue.run(file, async () => moveAside(file, version === undefined ? 'corrupt' : `newer-v${version}`));
    },

    async activities(profileId) {
      const dir = inside([...profileDirSegments(requireSafeId(profileId, 'profileId')), 'activity']);
      if ((await fileInfo(await unlinked(dir))) === null) return [];
      return documentIds(await io.list(dir), '.json');
    },

    async removeProfile(profileId) {
      const pid = requireSafeId(profileId, 'profileId');
      const dir = inside(profileDirSegments(pid));
      await queue.runBarrier(dir, async () => {
        await io.remove(await unlinked(dir), { recursive: true });
        recovered.delete(pid);
        for (const key of opened) {
          if (key.startsWith(`${pid}/`)) opened.delete(key);
        }
      });
    },
  };

  const pictures: PictureStore = {
    async save(profileId, input: SavePictureInput) {
      const pid = requireSafeId(profileId, 'profileId');
      const checked = requireSavePictureInput(input);
      return inPictureQueue(pid, async () => {
        const id = checked.id ?? newId();
        // A save under a known id creates or overwrites that picture, so a retry after an answer
        // that came too late replaces the first save instead of adding a second picture.
        if (checked.id !== undefined) {
          await refuseDeleted(pid, id);
          await keepReplacedVersion(pid, id, checked.png);
        }
        const files = await pictureFiles(pid, 'gallery', id);
        await commitPair(io, files, checked.png, checked.thumbnail);
        opened.delete(`${pid}/${id}`);
        if (checked.updatedAt !== undefined) await io.setTime(files.picture, checked.updatedAt);
        return summary(files.picture, id);
      });
    },

    async list(profileId, place) {
      const pid = requireSafeId(profileId, 'profileId');
      const where = requirePicturePlace(place);
      return inPictureQueue(pid, async () => {
        if (where === 'deleted') return (await pruneDeleted(pid)).toSorted(comparePictureSummaries);
        const dir = await unlinked(pictureDirName(pid, where));
        let names: string[];
        try {
          names = await io.list(dir);
        } catch (error) {
          if (errorCode(error) === 'ENOENT') return [];
          throw error;
        }
        const ids = names
          .filter((name) => name.endsWith(PICTURE_SUFFIX) && !name.endsWith(THUMBNAIL_SUFFIX))
          .map((name) => name.slice(0, -PICTURE_SUFFIX.length))
          .filter((id) => isSafeId(id));
        const summaries = await Promise.all(ids.map((id) => listed(path.join(dir, `${id}${PICTURE_SUFFIX}`), id)));
        return summaries.filter((item) => item !== null).toSorted(comparePictureSummaries);
      });
    },

    async profiles() {
      const dir = inside(['profile']);
      if ((await fileInfo(await unlinked(dir))) === null) return [];
      const found: string[] = [];
      for (const id of await io.list(dir)) {
        // A link or a stray file is not a profile's folder, so it is left alone.
        if (!isSafeId(id) || (await fileInfo(path.join(dir, id)))?.isDirectory() !== true) continue;
        if ((await fileInfo(path.join(dir, id, 'pictures')))?.isDirectory() === true) found.push(id);
      }
      return found.toSorted();
    },

    async read(profileId, id, file) {
      const pid = requireSafeId(profileId, 'profileId');
      const picId = requireSafeId(id, 'id');
      const kind = requirePictureFile(file);
      return inPictureQueue(pid, async () => {
        for (const place of PICTURE_PLACES) {
          const target = (await pictureFiles(pid, place, picId))[kind];
          let bytes: Uint8Array;
          try {
            bytes = await io.read(target, pictureByteLimit(kind), `saved ${kind}`);
          } catch (error) {
            if (errorCode(error) === 'ENOENT') continue;
            throw error;
          }
          const checked = assertStoredPng(bytes, kind, picId);
          if (place === 'gallery' && kind === 'picture') opened.add(`${pid}/${picId}`);
          return checked;
        }
        throw new BridgeError('not-found', `No ${kind} for picture ${picId}.`);
      });
    },

    async copy(profileId, id, destinationId = newId()) {
      const pid = requireSafeId(profileId, 'profileId');
      const picId = requireSafeId(id, 'id');
      const copyId = requireCopyId(picId, destinationId);
      return inPictureQueue(pid, async () => {
        const target = await pictureFiles(pid, 'gallery', copyId);
        const existing = await listed(target.picture, copyId);
        if (existing !== null) return existing;
        await refuseDeleted(pid, copyId);
        const source = await requirePicture(pid, 'gallery', picId);
        const png = assertStoredPng(
          await io.read(source.picture, pictureByteLimit('picture'), 'saved picture'),
          'picture',
          picId,
        );
        const rawThumbnail = await io
          .read(source.thumbnail, pictureByteLimit('thumbnail'), 'saved thumbnail')
          .catch((error: unknown) => {
            if (errorCode(error) === 'ENOENT') return null;
            throw error;
          });
        const thumbnail = rawThumbnail === null ? null : assertStoredPng(rawThumbnail, 'thumbnail', picId);
        await commitPair(io, target, png, thumbnail);
        return summary(target.picture, copyId);
      });
    },

    async trash(profileId, id, deletionId) {
      if (deletionId !== undefined) requireSafeId(deletionId, 'deletionId');
      await inPictureQueue(profileId, () => move(profileId, id, 'gallery', 'trash'));
    },

    async restore(profileId, id) {
      return inPictureQueue(profileId, async () => {
        const from = (await holds(profileId, 'trash', id)) ? 'trash' : 'deleted';
        const file = await move(profileId, id, from, 'gallery');
        if (from === 'deleted') await removeFile(path.join(pictureDirName(profileId, 'deleted'), id + DELETED_SUFFIX));
        return summary(file, id);
      });
    },

    async purge(profileId, id, deletionId) {
      if (deletionId !== undefined) requireSafeId(deletionId, 'deletionId');
      await inPictureQueue(profileId, async () => {
        await requirePicture(profileId, 'trash', id);
        // Dated before the move, so a picture is never in the folder without its date.
        const stamp = await deletionStamp(profileId, id);
        await mkdir(path.dirname(stamp), { recursive: true });
        await writeDeletionStamp(profileId, id);
        await move(profileId, id, 'trash', 'deleted');
        await pruneDeleted(profileId);
      });
    },
  };

  const works: WorkStore = {
    async save(profileId, kind, input: SaveWorkInput) {
      const pid = requireSafeId(profileId, 'profileId');
      const checkedKind = requireWorkKind(kind);
      const checked = requireSaveWorkInput(checkedKind, input);
      return inPictureQueue(pid, async () => {
        const id = checked.id ?? newId();
        if (checked.id !== undefined) await refuseDeletedWork(pid, checkedKind, id);
        const paths = await workPaths(pid, checkedKind, 'saved', id);
        const stagedData = paths.data + STAGED_SUFFIX;
        const stagedThumb = paths.thumbnail + STAGED_SUFFIX;
        const assetEntries = Object.entries(checked.putAssets ?? {});
        const stagedAssets: Array<{ staged: string; target: string }> = [];
        try {
          await io.write(stagedData, checked.data);
          await io.write(stagedThumb, checked.thumbnail);
          for (const [assetId, bytes] of assetEntries) {
            const target = await unlinked(path.join(paths.assetsDir, `${assetId}${PICTURE_SUFFIX}`));
            const staged = target + STAGED_SUFFIX;
            await io.write(staged, bytes);
            stagedAssets.push({ staged, target });
          }
          await syncDirectory(paths.dir);
          if (stagedAssets.length > 0) await syncDirectory(paths.assetsDir);
        } catch (error) {
          for (const { staged } of stagedAssets) await removeFile(staged).catch(() => undefined);
          await removeFile(stagedThumb).catch(() => undefined);
          await removeFile(stagedData).catch(() => undefined);
          throw error;
        }
        try {
          await io.rename(stagedData, paths.data);
        } catch (error) {
          for (const { staged } of stagedAssets) await removeFile(staged).catch(() => undefined);
          await removeFile(stagedThumb).catch(() => undefined);
          await removeFile(stagedData).catch(() => undefined);
          throw error;
        }
        await io.rename(stagedThumb, paths.thumbnail);
        for (const { staged, target } of stagedAssets) await io.rename(staged, target);
        for (const assetId of checked.removeAssets ?? []) {
          const target = path.join(paths.assetsDir, `${assetId}${PICTURE_SUFFIX}`);
          await removeFile(target);
        }
        if (checked.updatedAt !== undefined) await io.setTime(paths.data, checked.updatedAt);
        const info = await lstat(paths.data);
        return { id, kind: checkedKind, updatedAt: Math.floor(info.mtimeMs) };
      });
    },

    async list(profileId, kind, place) {
      const pid = requireSafeId(profileId, 'profileId');
      const checkedKind = requireWorkKind(kind);
      const where = requireWorkPlace(place);
      return inPictureQueue(pid, async () => {
        if (where === 'deleted') {
          return ((await pruneDeletedAll(pid)).works.get(checkedKind) ?? []).toSorted(compareWorkSummaries);
        }
        const dir = await unlinked(workDirName(pid, checkedKind, where));
        const ids = await listWorkIds(dir);
        const items = await Promise.all(ids.map((id) => listedWork(pid, checkedKind, where, id)));
        return items.filter((item) => item !== null).toSorted(compareWorkSummaries);
      });
    },

    async profiles() {
      const dir = inside(['profile']);
      if ((await fileInfo(await unlinked(dir))) === null) return [];
      const found: string[] = [];
      for (const id of await io.list(dir)) {
        if (!isSafeId(id) || (await fileInfo(path.join(dir, id)))?.isDirectory() !== true) continue;
        if ((await fileInfo(path.join(dir, id, 'works')))?.isDirectory() === true) found.push(id);
      }
      return found.toSorted();
    },

    async readData(profileId, kind, id) {
      const pid = requireSafeId(profileId, 'profileId');
      const checkedKind = requireWorkKind(kind);
      const workId = requireSafeId(id, 'id');
      return inPictureQueue(pid, async () => {
        for (const place of WORK_PLACES) {
          const target = (await workPaths(pid, checkedKind, place, workId)).data;
          const text = await readText(target, `saved ${checkedKind} data`);
          if (text !== null) return assertStoredWorkData(checkedKind, text);
        }
        throw new BridgeError('not-found', `No ${checkedKind} ${workId}.`);
      });
    },

    async readThumbnail(profileId, kind, id) {
      const pid = requireSafeId(profileId, 'profileId');
      const checkedKind = requireWorkKind(kind);
      const workId = requireSafeId(id, 'id');
      return inPictureQueue(pid, async () => {
        for (const place of WORK_PLACES) {
          const target = (await workPaths(pid, checkedKind, place, workId)).thumbnail;
          let bytes: Uint8Array;
          try {
            bytes = await io.read(target, pictureByteLimit('thumbnail'), 'saved work thumbnail');
          } catch (error) {
            if (errorCode(error) === 'ENOENT') continue;
            throw error;
          }
          return assertStoredPng(bytes, 'thumbnail', workId);
        }
        throw new BridgeError('not-found', `No thumbnail for ${checkedKind} ${workId}.`);
      });
    },

    async listAssets(profileId, kind, id) {
      const pid = requireSafeId(profileId, 'profileId');
      const checkedKind = requireWorkKind(kind);
      const workId = requireSafeId(id, 'id');
      return inPictureQueue(pid, async () => {
        for (const place of WORK_PLACES) {
          const paths = await workPaths(pid, checkedKind, place, workId);
          if ((await fileInfo(paths.data)) === null) continue;
          return listWorkAssetsIn(paths.assetsDir);
        }
        throw new BridgeError('not-found', `No ${checkedKind} ${workId}.`);
      });
    },

    async readAsset(profileId, kind, id, assetId) {
      const pid = requireSafeId(profileId, 'profileId');
      const checkedKind = requireWorkKind(kind);
      const workId = requireSafeId(id, 'id');
      const checkedAsset = requireSafeId(assetId, 'assetId');
      return inPictureQueue(pid, async () => {
        for (const place of WORK_PLACES) {
          const paths = await workPaths(pid, checkedKind, place, workId);
          const target = await unlinked(path.join(paths.assetsDir, `${checkedAsset}${PICTURE_SUFFIX}`));
          let bytes: Uint8Array;
          try {
            bytes = await io.read(target, pictureByteLimit('picture'), `saved asset ${checkedAsset}`);
          } catch (error) {
            if (errorCode(error) === 'ENOENT') continue;
            throw error;
          }
          return assertStoredWorkAsset(bytes, checkedAsset);
        }
        throw new BridgeError('not-found', `No asset ${checkedAsset} for ${checkedKind} ${workId}.`);
      });
    },

    async copy(profileId, kind, id, destinationId = newId()) {
      const pid = requireSafeId(profileId, 'profileId');
      const checkedKind = requireWorkKind(kind);
      const workId = requireSafeId(id, 'id');
      const copyId = requireCopyId(workId, destinationId);
      return inPictureQueue(pid, async () => {
        const existing = await listedWork(pid, checkedKind, 'saved', copyId);
        if (existing !== null) return existing;
        await refuseDeletedWork(pid, checkedKind, copyId);
        const source = await requireWork(pid, checkedKind, 'saved', workId);
        const data = assertStoredWorkData(checkedKind, await readText(source.data, `saved ${checkedKind} data`));
        const thumbnail = assertStoredPng(
          await io.read(source.thumbnail, pictureByteLimit('thumbnail'), 'saved work thumbnail'),
          'thumbnail',
          workId,
        );
        const putAssets: Record<string, Uint8Array> = {};
        for (const assetId of await listWorkAssetsIn(source.assetsDir)) {
          const raw = await io.read(
            await unlinked(path.join(source.assetsDir, `${assetId}${PICTURE_SUFFIX}`)),
            pictureByteLimit('picture'),
            `saved asset ${assetId}`,
          );
          putAssets[assetId] = assertStoredWorkAsset(raw, assetId);
        }
        const target = await workPaths(pid, checkedKind, 'saved', copyId);
        const stagedData = target.data + STAGED_SUFFIX;
        const stagedThumb = target.thumbnail + STAGED_SUFFIX;
        const stagedAssets: Array<{ staged: string; dest: string }> = [];
        try {
          await io.write(stagedData, data);
          await io.write(stagedThumb, thumbnail);
          for (const [assetId, bytes] of Object.entries(putAssets)) {
            const dest = await unlinked(path.join(target.assetsDir, `${assetId}${PICTURE_SUFFIX}`));
            const staged = dest + STAGED_SUFFIX;
            await io.write(staged, bytes);
            stagedAssets.push({ staged, dest });
          }
          await syncDirectory(target.dir);
          if (stagedAssets.length > 0) await syncDirectory(target.assetsDir);
          await io.rename(stagedData, target.data);
          await io.rename(stagedThumb, target.thumbnail);
          for (const { staged, dest } of stagedAssets) await io.rename(staged, dest);
        } catch (error) {
          for (const { staged } of stagedAssets) await removeFile(staged).catch(() => undefined);
          await removeFile(stagedThumb).catch(() => undefined);
          await removeFile(stagedData).catch(() => undefined);
          throw error;
        }
        const info = await lstat(target.data);
        return { id: copyId, kind: checkedKind, updatedAt: Math.floor(info.mtimeMs) };
      });
    },

    async trash(profileId, kind, id, deletionId) {
      if (deletionId !== undefined) requireSafeId(deletionId, 'deletionId');
      await inPictureQueue(profileId, () => moveWork(profileId, kind, id, 'saved', 'trash'));
    },

    async restore(profileId, kind, id) {
      const pid = requireSafeId(profileId, 'profileId');
      const checkedKind = requireWorkKind(kind);
      const workId = requireSafeId(id, 'id');
      return inPictureQueue(pid, async () => {
        const from: WorkPlace =
          (await fileInfo(workItemDir(pid, checkedKind, 'trash', workId))) !== null ? 'trash' : 'deleted';
        const target = await moveWork(pid, checkedKind, workId, from, 'saved');
        if (from === 'deleted') {
          await removeFile(path.join(workDirName(pid, checkedKind, 'deleted'), workId + DELETED_SUFFIX));
        }
        const info = await lstat(target.data);
        return { id: workId, kind: checkedKind, updatedAt: Math.floor(info.mtimeMs) };
      });
    },

    async purge(profileId, kind, id, deletionId) {
      if (deletionId !== undefined) requireSafeId(deletionId, 'deletionId');
      const pid = requireSafeId(profileId, 'profileId');
      const checkedKind = requireWorkKind(kind);
      const workId = requireSafeId(id, 'id');
      await inPictureQueue(pid, async () => {
        await requireWork(pid, checkedKind, 'trash', workId);
        const stamp = await workDeletionStamp(pid, checkedKind, workId);
        await mkdir(path.dirname(stamp), { recursive: true });
        await writeWorkDeletionStamp(pid, checkedKind, workId);
        await moveWork(pid, checkedKind, workId, 'trash', 'deleted');
        await pruneDeletedAll(pid);
      });
    },
  };

  return { root, documents, pictures, works };
}

/** File system calls that confirm the path's folder first. See `io` in createFileStore. */
interface CheckedIo {
  write(file: string, data: string | Uint8Array): Promise<void>;
  rename(from: string, to: string): Promise<void>;
  /** Removes a file, or a folder with `recursive`. Nothing there is fine. */
  remove(file: string, options?: { recursive?: boolean }): Promise<void>;
  list(dir: string): Promise<string[]>;
  read(file: string, max: number, label: string): Promise<Uint8Array>;
  /** Sets a file's saved time, which listings show. */
  setTime(file: string, ms: number): Promise<void>;
}

/** One of a profile's picture folders, and the names in it, during recovery. */
interface PictureFolder {
  readonly place: PicturePlace;
  readonly dir: string;
  /** The plain files. */
  readonly names: Set<string>;
  /** Everything else there, such as a link or a folder. */
  readonly others: ReadonlySet<string>;
  changed: boolean;
}

/**
 * Writes a picture and its thumbnail so that a crash or failure at any step leaves the old pair
 * or the new pair, never one of each. Both files are staged complete and flushed first. The
 * picture's rename is the commit point: while its staged file exists nothing has changed, and
 * once it is gone the staged thumbnail only needs its rename. `recoverPictures` finishes or
 * discards what a stopped commit left.
 */
async function commitPair(
  io: CheckedIo,
  files: Record<PictureFile, string>,
  png: Uint8Array,
  thumbnail: Uint8Array | null,
) {
  const staged = { picture: files.picture + STAGED_SUFFIX, thumbnail: files.thumbnail + STAGED_SUFFIX };
  try {
    await io.write(staged.picture, png);
    if (thumbnail !== null) await io.write(staged.thumbnail, thumbnail);
    await syncDirectory(path.dirname(files.picture));
  } catch (error) {
    await discardStaged(io, staged).catch(() => undefined);
    throw error;
  }
  try {
    await io.rename(staged.picture, files.picture);
  } catch (error) {
    await discardStaged(io, staged).catch(() => undefined);
    throw error;
  }
  if (thumbnail === null) {
    await io.remove(files.thumbnail);
    return;
  }
  await syncDirectory(path.dirname(files.picture));
  await io.rename(staged.thumbnail, files.thumbnail);
}

/** Removes staged files, the thumbnail first, so a stop halfway still reads as "never committed". */
async function discardStaged(io: CheckedIo, staged: Record<PictureFile, string>): Promise<void> {
  await io.remove(staged.thumbnail);
  await io.remove(staged.picture);
}

function pictureIdsOf(names: Iterable<string>): Set<string> {
  const ids = new Set<string>();
  for (const name of names) {
    if (name.endsWith(PICTURE_SUFFIX) && !name.endsWith(THUMBNAIL_SUFFIX)) {
      const id = name.slice(0, -PICTURE_SUFFIX.length);
      if (isSafeId(id)) ids.add(id);
    }
  }
  return ids;
}

/**
 * Reconciles thumbnails that have no picture beside them: moves one whose picture lives in another
 * folder, unless that folder already has its own thumbnail, and removes orphans.
 */
async function reconcileThumbnails(io: CheckedIo, folders: readonly PictureFolder[]): Promise<void> {
  const pictures = new Map(folders.map((folder) => [folder, pictureIdsOf([...folder.names, ...folder.others])]));
  for (const folder of folders) {
    for (const name of folder.names) {
      if (!name.endsWith(THUMBNAIL_SUFFIX)) continue;
      const id = name.slice(0, -THUMBNAIL_SUFFIX.length);
      if (!isSafeId(id) || pictures.get(folder)?.has(id) === true) continue;
      const file = path.join(folder.dir, name);
      const owner = folders.find(
        (other) => pictures.get(other)?.has(id) === true && !other.names.has(name) && !other.others.has(name),
      );
      if (owner === undefined) {
        await io.remove(file);
      } else {
        await io.rename(file, path.join(owner.dir, name));
        owner.names.add(name);
        owner.changed = true;
      }
      folder.names.delete(name);
      folder.changed = true;
    }
  }
}

/** Filesystems such as FUSE, exFAT, or SMB may not support fsync on a directory handle. */
const UNSUPPORTED_DIR_SYNC_CODES = new Set(['EINVAL', 'ENOTSUP', 'ENOSYS']);

/**
 * Flushes a directory's entries, so a rename is on disk before the next one. Windows cannot
 * open a directory for this and orders its own metadata writes, so it skips the flush. It
 * reads and changes no data, so it needs no folder check.
 */
async function syncDirectory(dir: string): Promise<void> {
  if (process.platform === 'win32') return;
  let handle: Awaited<ReturnType<typeof open>>;
  try {
    handle = await open(dir, 'r');
  } catch (error) {
    if (UNSUPPORTED_DIR_SYNC_CODES.has(errorCode(error))) return;
    throw error;
  }
  try {
    await handle.sync();
  } catch (error) {
    if (UNSUPPORTED_DIR_SYNC_CODES.has(errorCode(error))) return;
    throw error;
  } finally {
    await handle.close();
  }
}

function linkError(): BridgeError {
  return new BridgeError('forbidden', 'The data directory holds a link, which the app does not follow.');
}

/** The file's own details without following a link, or null when nothing is there. */
async function fileInfo(file: string) {
  try {
    return await lstat(file);
  } catch (error) {
    if (errorCode(error) === 'ENOENT') return null;
    throw error;
  }
}

async function isPlainFile(file: string): Promise<boolean> {
  return (await fileInfo(file))?.isFile() === true;
}

async function summary(file: string, id: string): Promise<PictureSummary> {
  const info = await lstat(file);
  return { id, updatedAt: Math.floor(info.mtimeMs) };
}

/** A listed picture, or null for a name that is a link or anything but a plain file. */
async function listed(file: string, id: string): Promise<PictureSummary | null> {
  const info = await fileInfo(file);
  return info?.isFile() === true ? { id, updatedAt: Math.floor(info.mtimeMs) } : null;
}

/** O_NOFOLLOW does not exist on Windows, where Node leaves it undefined. */
const NO_FOLLOW = process.platform === 'win32' ? 0 : constants.O_NOFOLLOW;

/**
 * Reads at most `max` bytes. A file over the cap rejects before its bytes are allocated, and a
 * file that grows during the read rejects once it passes the cap. The store calls it through
 * `io.read`, which checks the folder first.
 */
async function readCappedUnchecked(file: string, max: number, label: string): Promise<Uint8Array> {
  const handle = await open(file, constants.O_RDONLY | NO_FOLLOW);
  try {
    const info = await handle.stat();
    if (!info.isFile()) throw new BridgeError('io', `The ${label} is not a file.`);
    if (info.size > max) throw new BridgeError('too-large', `The ${label} is over ${max} bytes.`);
    let buffer = new Uint8Array(Math.min(info.size, max) + 1);
    let length = 0;
    for (;;) {
      if (length === buffer.length) {
        // The file grew after the size check. One byte past the cap is enough to refuse it.
        if (length > max) throw new BridgeError('too-large', `The ${label} is over ${max} bytes.`);
        const larger = new Uint8Array(Math.min(buffer.length * 2, max + 1));
        larger.set(buffer);
        buffer = larger;
      }
      const { bytesRead } = await handle.read(buffer, length, buffer.length - length, null);
      if (bytesRead === 0) return buffer.subarray(0, length);
      length += bytesRead;
    }
  } finally {
    await handle.close();
  }
}
