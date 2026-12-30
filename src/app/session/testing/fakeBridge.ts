import { describeDevice, type DeviceTraits } from '../../../core/platform/device.ts';
import {
  BridgeError,
  comparePictureSummaries,
  compareWorkSummaries,
  type PictureFile,
  type PictureSummary,
  type PlatformBridge,
  type SavePictureInput,
  type SaveWorkInput,
  type WorkSummary,
} from '../../../core/platform/bridge.ts';
import {
  documentIds,
  lastGoodFileName,
  isDocumentName,
  isWorkKind,
  PICTURE_PLACES,
  profileDocumentPrefix,
  WORK_KINDS,
  WORK_PLACES,
  type DocumentName,
  type PicturePlace,
  type WorkKind,
  type WorkPlace,
} from '../../../core/platform/names.ts';
import { expiredDeletions, keepsReplacedVersion } from '../../../core/platform/retention.ts';
import {
  assertStoredDocumentText,
  assertStoredPng,
  assertStoredWorkAsset,
  assertStoredWorkData,
  requireCopyId,
  requireDocumentName,
  requireDocumentText,
  requireDocumentVersion,
  requirePictureFile,
  requirePicturePlace,
  requireSafeId,
  requireSavePictureInput,
  requireSaveWorkInput,
  requireWorkKind,
  requireWorkPlace,
} from '../../../core/platform/validation.ts';
import { resolveWorkAssets } from '../../../core/storage/works.ts';
import type { TestInfo } from '../../../core/platform/testInfo.ts';

/**
 * A PlatformBridge at the I/O edge for unit tests. Documents and pictures live in memory. Every
 * call is logged in order, so a test can assert what reached the platform. Window and output
 * calls throw unless a test configures them, so code that starts using a new part of the bridge
 * fails loudly instead of getting `undefined`.
 *
 * `holdWrites()` parks every document write until the test settles it with `release()` or
 * `fail()`, so a test can control the order in which writes finish.
 */
export interface FakeBridge {
  readonly bridge: PlatformBridge;
  /** Saved document text by name. Tests read and seed it directly. */
  readonly documents: Map<DocumentName, string>;
  /** The last good copy of each document, as every write keeps it. Tests read and seed it. */
  readonly backups: Map<DocumentName, string>;
  /** Names that were set aside, in order. */
  readonly setAside: DocumentName[];
  /** Every bridge call, as `<area>.<method> <first argument>`. */
  readonly calls: string[];
  /** Parks writes from now on. */
  holdWrites(): void;
  /** Releases every parked write, in order, and stops parking new ones. */
  resumeWrites(): void;
  /** Writes parked so far, oldest first. */
  readonly heldWrites: readonly HeldWrite[];
  /** Resolves once at least `count` writes have been parked. */
  heldWritesReach(count: number): Promise<void>;
  /** Makes the next document operation of this kind on this name reject with the error. Calls add up. */
  failNext(operation: 'read' | 'write' | 'removeProfile', target: string, error: Error): void;
  /** Picture ids saved per profile and place. */
  pictureIds(profileId: string, place: PicturePlace): string[];
}

interface HeldWrite {
  readonly name: DocumentName;
  readonly text: string;
  /** Stores the text and resolves the write. */
  release(): void;
  /** Rejects the write and stores nothing. */
  fail(error: Error): void;
}

export interface FakeBridgeOptions {
  documents?: Partial<Record<DocumentName, string>>;
  /** Last good copies already on disk. */
  backups?: Partial<Record<DocumentName, string>>;
  /** What `info().test` returns. Omit it for a run that is not under test. */
  test?: TestInfo;
  /** Implementations for window calls the test expects. Anything else throws. */
  window?: Partial<PlatformBridge['window']>;
  /** Whether `info()` reports Electron (default true). */
  isElectron?: boolean;
  /** The clock pictures use for `updatedAt` and `deletedAt`. */
  now?: () => number;
  /** The recently deleted size cap per profile. */
  maxDeletedBytes?: number;
  /**
   * Enforce strict PNG signature, byte caps, and input shape checks on pictures (matches real
   * bridges). Defaults to false so session/UI unit tests can pass minimal byte fixtures.
   */
  strictPng?: boolean;
}

interface StoredPicture {
  png: Uint8Array;
  thumbnail: Uint8Array;
  updatedAt: number;
  /** Set while recently deleted. */
  deletedAt?: number;
  deletedSeq?: number;
}

/** The device a fake bridge says it is on: a desktop, in the app or in a browser. */
export function fakeTraits(isElectron = true): DeviceTraits {
  return describeDevice({
    host: isElectron ? 'electron' : 'browser',
    touchPrimary: false,
    anyFinePointer: true,
    screenShortSide: 1080,
    typedOnKeys: false,
  });
}

function notConfigured(name: string): never {
  throw new Error(`fakeBridge: ${name} was called but the test did not configure it.`);
}

export function createFakeBridge(options: FakeBridgeOptions = {}): FakeBridge {
  const documents = new Map<DocumentName, string>();
  const backups = new Map<DocumentName, string>();
  /** Documents set aside as newer, by name. */
  const newer = new Map<DocumentName, Array<{ version: number; text: string }>>();
  for (const [name, text] of Object.entries(options.documents ?? {})) {
    if (!isDocumentName(name)) throw new Error(`fakeBridge: ${name} is not a document name.`);
    if (text !== undefined) documents.set(name, text);
  }
  for (const [name, text] of Object.entries(options.backups ?? {})) {
    if (!isDocumentName(name)) throw new Error(`fakeBridge: ${name} is not a document name.`);
    if (text !== undefined) backups.set(name, text);
  }
  const setAside: DocumentName[] = [];
  const calls: string[] = [];
  const heldWrites: HeldWrite[] = [];
  const failures = new Map<string, Error[]>();
  const pictures = new Map<string, Map<string, StoredPicture>>();
  interface StoredWork {
    kind: WorkKind;
    data: string;
    thumbnail: Uint8Array;
    assets: Map<string, Uint8Array>;
    updatedAt: number;
    deletedAt?: number;
    deletedSeq?: number;
    deletionId?: string;
  }
  const works = new Map<string, Map<string, StoredWork>>();
  let nextWorkId = 1;
  let nextDeletedSeq = 1;
  const now = options.now ?? (() => 1_000);
  let holding = false;
  const heldWaiters: Array<{ count: number; resolve: () => void }> = [];
  let nextPictureId = 1;
  let nextKeptId = 1;
  const opened = new Set<string>();

  function takeFailure(operation: string, target: string): Error | undefined {
    const key = `${operation} ${target}`;
    return failures.get(key)?.shift();
  }

  function place(profileId: string, where: PicturePlace): Map<string, StoredPicture> {
    const key = `${profileId}/${where}`;
    let found = pictures.get(key);
    if (found === undefined) {
      found = new Map();
      pictures.set(key, found);
    }
    return found;
  }

  function summary(id: string, picture: StoredPicture): PictureSummary {
    return {
      id,
      updatedAt: picture.updatedAt,
      ...(picture.deletedAt === undefined ? {} : { deletedAt: picture.deletedAt }),
    };
  }

  function isDeleted(profileId: string, id: string): boolean {
    return place(profileId, 'trash').has(id) || place(profileId, 'deleted').has(id);
  }

  function workPlace(profileId: string, kind: WorkKind, where: WorkPlace): Map<string, StoredWork> {
    const key = `${profileId}/${kind}/${where}`;
    let found = works.get(key);
    if (found === undefined) {
      found = new Map();
      works.set(key, found);
    }
    return found;
  }

  function workSummary(id: string, work: StoredWork): WorkSummary {
    return {
      id,
      kind: work.kind,
      updatedAt: work.updatedAt,
      ...(work.deletedAt === undefined ? {} : { deletedAt: work.deletedAt }),
      ...(work.deletionId === undefined ? {} : { deletionId: work.deletionId }),
    };
  }

  function isDeletedWork(profileId: string, kind: WorkKind, id: string): boolean {
    return workPlace(profileId, kind, 'trash').has(id) || workPlace(profileId, kind, 'deleted').has(id);
  }

  function workBytes(work: StoredWork): number {
    let total = new TextEncoder().encode(work.data).length + work.thumbnail.length;
    for (const bytes of work.assets.values()) total += bytes.length;
    return total;
  }

  function pruneDeleted(profileId: string): void {
    const deletedPics = place(profileId, 'deleted');
    const sized = [
      ...[...deletedPics].map(([id, picture]) => ({
        id: `p:${id}`,
        deletedAt: picture.deletedAt ?? now(),
        deletedSeq: picture.deletedSeq ?? 0,
        bytes: picture.png.length + picture.thumbnail.length,
      })),
      ...WORK_KINDS.flatMap((kind) =>
        [...workPlace(profileId, kind, 'deleted')].map(([id, work]) => ({
          id: `w:${kind}:${id}`,
          deletedAt: work.deletedAt ?? now(),
          deletedSeq: work.deletedSeq ?? 0,
          bytes: workBytes(work),
        })),
      ),
    ];
    for (const key of expiredDeletions(sized, now(), options.maxDeletedBytes)) {
      if (key.startsWith('p:')) {
        deletedPics.delete(key.slice(2));
      } else {
        const [, kind = '', id = ''] = key.split(':');
        if (isWorkKind(kind)) workPlace(profileId, kind, 'deleted').delete(id);
      }
    }
  }

  function take(profileId: string, where: PicturePlace, id: string): StoredPicture {
    const picture = place(profileId, where).get(id);
    if (picture === undefined) throw new BridgeError('not-found', `No picture ${id} in ${where}.`);
    return picture;
  }

  const window: PlatformBridge['window'] = {
    getState: options.window?.getState ?? (() => notConfigured('window.getState')),
    setFullscreen: options.window?.setFullscreen ?? (() => notConfigured('window.setFullscreen')),
    setKioskLock: options.window?.setKioskLock ?? (() => notConfigured('window.setKioskLock')),
    onCloseRequest: options.window?.onCloseRequest ?? (() => notConfigured('window.onCloseRequest')),
    onMenuCommand: options.window?.onMenuCommand ?? (() => notConfigured('window.onMenuCommand')),
    acknowledgeCloseRequest:
      options.window?.acknowledgeCloseRequest ?? (() => notConfigured('window.acknowledgeCloseRequest')),
    quit: options.window?.quit ?? (() => notConfigured('window.quit')),
  };

  const bridge: PlatformBridge = {
    info: () => {
      calls.push('info');
      return Promise.resolve({
        ...fakeTraits(options.isElectron ?? true),
        os: 'linux',
        appVersion: '0.0.0-test',
        isElectron: options.isElectron ?? true,
        ...(options.test === undefined ? {} : { test: options.test }),
      });
    },
    documents: {
      read: async (name, upTo) => {
        calls.push(`documents.read ${name}`);
        const key = requireDocumentName(name);
        const error = takeFailure('read', key);
        if (error !== undefined) throw error;
        const aside = newer.get(key) ?? [];
        const limit = requireDocumentVersion(upTo) ?? -1;
        const back = aside.filter((file) => file.version <= limit).toSorted((a, b) => a.version - b.version);
        const latest = back.at(-1);
        if (latest !== undefined) {
          aside.splice(aside.indexOf(latest), 1);
          documents.set(key, latest.text);
        }
        const stored = documents.get(key);
        if (stored === undefined) return null;
        return assertStoredDocumentText(key, stored);
      },
      write: async (name, text) => {
        calls.push(`documents.write ${name}`);
        const key = requireDocumentName(name);
        const checked = requireDocumentText(key, text);
        const error = takeFailure('write', key);
        if (error !== undefined) throw error;
        const store = () => {
          documents.set(key, checked);
          backups.set(key, checked);
        };
        if (!holding) {
          store();
          return;
        }
        let settled = false;
        await new Promise<void>((resolve, reject) => {
          heldWrites.push({
            name: key,
            text: checked,
            release: () => {
              if (settled) return;
              settled = true;
              store();
              resolve();
            },
            fail: (reason) => {
              if (settled) return;
              settled = true;
              reject(reason);
            },
          });
          for (const waiter of heldWaiters.filter((w) => w.count <= heldWrites.length)) {
            heldWaiters.splice(heldWaiters.indexOf(waiter), 1);
            waiter.resolve();
          }
        });
      },
      readBackup: async (name) => {
        calls.push(`documents.readBackup ${name}`);
        const key = requireDocumentName(name);
        const stored = backups.get(key);
        return stored === undefined ? null : assertStoredDocumentText(key, stored);
      },
      setAside: async (name, newerVersion) => {
        calls.push(`documents.setAside ${name}`);
        const key = requireDocumentName(name);
        const version = requireDocumentVersion(newerVersion);
        const text = documents.get(key);
        const existed = documents.delete(key);
        if (existed) setAside.push(key);
        if (text !== undefined && version !== undefined) {
          newer.set(key, [...(newer.get(key) ?? []), { version, text }]);
        }
        return existed;
      },
      activities: async (profileId) => {
        calls.push(`documents.activities ${profileId}`);
        const prefix = `${profileDocumentPrefix(requireSafeId(profileId, 'profileId'))}activity/`;
        const names = [...documents.keys(), ...[...backups.keys()].map(lastGoodFileName)];
        return documentIds(
          names.flatMap((name) => (name.startsWith(prefix) ? [name.slice(prefix.length)] : [])),
          '',
        );
      },
      removeProfile: async (profileId) => {
        calls.push(`documents.removeProfile ${profileId}`);
        const pid = requireSafeId(profileId, 'profileId');
        const error = takeFailure('removeProfile', pid);
        if (error !== undefined) throw error;
        const prefix = profileDocumentPrefix(pid);
        for (const map of [documents, backups, newer]) {
          for (const name of map.keys()) {
            if (name.startsWith(prefix)) map.delete(name);
          }
        }
        for (const where of PICTURE_PLACES) pictures.delete(`${pid}/${where}`);
        for (const kind of WORK_KINDS) {
          for (const where of WORK_PLACES) works.delete(`${pid}/${kind}/${where}`);
        }
      },
    },
    pictures: {
      save: async (profileId, input: SavePictureInput) => {
        calls.push(`pictures.save ${profileId}`);
        const pid = requireSafeId(profileId, 'profileId');
        const checked = options.strictPng === true ? requireSavePictureInput(input) : input;
        const id = checked.id === undefined ? `picture-${nextPictureId++}` : requireSafeId(checked.id, 'id');
        if (checked.id !== undefined && isDeleted(pid, id)) {
          throw new BridgeError('not-found', `Picture ${id} was deleted.`);
        }
        const replaced = place(pid, 'gallery').get(id);
        const wasOpened = opened.delete(`${pid}/${id}`);
        if (
          replaced !== undefined &&
          keepsReplacedVersion({ opened: wasOpened, before: replaced.png, after: checked.png })
        ) {
          place(pid, 'deleted').set(`kept-${nextKeptId++}`, {
            ...replaced,
            deletedAt: now(),
            deletedSeq: nextDeletedSeq++,
          });
          pruneDeleted(pid);
        }
        const updatedAt = checked.updatedAt ?? now();
        const picture = { png: checked.png.slice(), thumbnail: checked.thumbnail.slice(), updatedAt };
        place(pid, 'gallery').set(id, picture);
        return summary(id, picture);
      },
      list: async (profileId, where) => {
        calls.push(`pictures.list ${profileId}`);
        const pid = requireSafeId(profileId, 'profileId');
        const validPlace = requirePicturePlace(where);
        if (validPlace === 'deleted') pruneDeleted(pid);
        const found = [...place(pid, validPlace)].map(([id, picture]) => summary(id, picture));
        return found.toSorted(comparePictureSummaries);
      },
      profiles: async () => {
        calls.push('pictures.profiles');
        const ids = [...pictures].filter(([, held]) => held.size > 0).map(([key]) => key.split('/')[0] ?? '');
        return [...new Set(ids)].toSorted();
      },
      read: async (profileId, id, file: PictureFile) => {
        calls.push(`pictures.read ${profileId}`);
        const pid = requireSafeId(profileId, 'profileId');
        const picId = requireSafeId(id, 'id');
        const kind = requirePictureFile(file);
        const gallery = place(pid, 'gallery').get(picId);
        const picture = gallery ?? place(pid, 'trash').get(picId) ?? take(pid, 'deleted', picId);
        if (gallery !== undefined && kind === 'picture') opened.add(`${pid}/${picId}`);
        const bytes = kind === 'picture' ? picture.png : picture.thumbnail;
        return (options.strictPng === true ? assertStoredPng(bytes, kind, picId) : bytes).slice();
      },
      copy: async (profileId, id, destinationId = `picture-${nextPictureId++}`) => {
        calls.push(`pictures.copy ${profileId}`);
        const pid = requireSafeId(profileId, 'profileId');
        const picId = requireSafeId(id, 'id');
        const copyId = requireCopyId(picId, destinationId);
        const existing = place(pid, 'gallery').get(copyId);
        if (existing !== undefined) return summary(copyId, existing);
        if (isDeleted(pid, copyId)) {
          throw new BridgeError('not-found', `Picture ${copyId} was deleted.`);
        }
        const source = take(pid, 'gallery', picId);
        const png = options.strictPng === true ? assertStoredPng(source.png, 'picture', picId) : source.png;
        const thumbnail =
          options.strictPng === true ? assertStoredPng(source.thumbnail, 'thumbnail', picId) : source.thumbnail;
        const copy = { png: png.slice(), thumbnail: thumbnail.slice(), updatedAt: now() };
        place(pid, 'gallery').set(copyId, copy);
        return summary(copyId, copy);
      },
      trash: async (profileId, id, deletionId) => {
        calls.push(`pictures.trash ${profileId}`);
        const pid = requireSafeId(profileId, 'profileId');
        const picId = requireSafeId(id, 'id');
        if (deletionId !== undefined) requireSafeId(deletionId, 'deletionId');
        const picture = take(pid, 'gallery', picId);
        place(pid, 'gallery').delete(picId);
        place(pid, 'trash').set(picId, picture);
      },
      restore: async (profileId, id) => {
        calls.push(`pictures.restore ${profileId}`);
        const pid = requireSafeId(profileId, 'profileId');
        const picId = requireSafeId(id, 'id');
        const from = place(pid, 'trash').has(picId) ? 'trash' : 'deleted';
        const { deletedAt: _, deletedSeq: __, ...picture } = take(pid, from, picId);
        place(pid, from).delete(picId);
        place(pid, 'gallery').set(picId, picture);
        return summary(picId, picture);
      },
      purge: async (profileId, id, deletionId) => {
        calls.push(`pictures.purge ${profileId}`);
        const pid = requireSafeId(profileId, 'profileId');
        const picId = requireSafeId(id, 'id');
        if (deletionId !== undefined) requireSafeId(deletionId, 'deletionId');
        const picture = take(pid, 'trash', picId);
        place(pid, 'trash').delete(picId);
        place(pid, 'deleted').set(picId, { ...picture, deletedAt: now(), deletedSeq: nextDeletedSeq++ });
        pruneDeleted(pid);
      },
    },
    works: {
      save: async (profileId, kind, input: SaveWorkInput) => {
        calls.push(`works.save ${profileId}`);
        const pid = requireSafeId(profileId, 'profileId');
        const checkedKind = requireWorkKind(kind);
        const checked = requireSaveWorkInput(checkedKind, input);
        const id = checked.id === undefined ? `work-${nextWorkId++}` : requireSafeId(checked.id, 'id');
        if (checked.id !== undefined && isDeletedWork(pid, checkedKind, id)) {
          throw new BridgeError('not-found', `Work ${id} was deleted.`);
        }
        const existing = workPlace(pid, checkedKind, 'saved').get(id);
        const putAssets = checked.putAssets ?? {};
        const plan = resolveWorkAssets(
          checkedKind,
          checked.data,
          existing?.assets.keys() ?? [],
          Object.keys(putAssets),
        );
        if (!plan.ok) {
          throw new BridgeError(plan.reason === 'too-large' ? 'too-large' : 'invalid-argument', plan.detail);
        }
        const assets = new Map<string, Uint8Array>();
        for (const assetId of plan.assets) {
          const put = putAssets[assetId];
          if (put !== undefined) {
            assets.set(assetId, put.slice());
          } else {
            const kept = existing?.assets.get(assetId);
            if (kept !== undefined) assets.set(assetId, kept.slice());
          }
        }
        const work: StoredWork = {
          kind: checkedKind,
          data: checked.data,
          thumbnail: checked.thumbnail.slice(),
          assets,
          updatedAt: checked.updatedAt ?? now(),
        };
        workPlace(pid, checkedKind, 'saved').set(id, work);
        return workSummary(id, work);
      },
      list: async (profileId, kind, where) => {
        calls.push(`works.list ${profileId}`);
        const pid = requireSafeId(profileId, 'profileId');
        const checkedKind = requireWorkKind(kind);
        const validPlace = requireWorkPlace(where);
        if (validPlace === 'deleted') pruneDeleted(pid);
        return {
          items: [...workPlace(pid, checkedKind, validPlace)]
            .map(([id, work]) => workSummary(id, work))
            .toSorted(compareWorkSummaries),
          unreadable: 0,
        };
      },
      profiles: async () => {
        calls.push('works.profiles');
        const ids = [...works].filter(([, held]) => held.size > 0).map(([key]) => key.split('/')[0] ?? '');
        return [...new Set(ids)].toSorted();
      },
      readData: async (profileId, kind, id) => {
        const pid = requireSafeId(profileId, 'profileId');
        const checkedKind = requireWorkKind(kind);
        const workId = requireSafeId(id, 'id');
        for (const where of WORK_PLACES) {
          const found = workPlace(pid, checkedKind, where).get(workId);
          if (found !== undefined) return assertStoredWorkData(checkedKind, found.data);
        }
        throw new BridgeError('not-found', `No ${checkedKind} ${workId}.`);
      },
      readThumbnail: async (profileId, kind, id) => {
        const pid = requireSafeId(profileId, 'profileId');
        const checkedKind = requireWorkKind(kind);
        const workId = requireSafeId(id, 'id');
        for (const where of WORK_PLACES) {
          const found = workPlace(pid, checkedKind, where).get(workId);
          if (found !== undefined) {
            return (
              options.strictPng === true ? assertStoredPng(found.thumbnail, 'thumbnail', workId) : found.thumbnail
            ).slice();
          }
        }
        throw new BridgeError('not-found', `No thumbnail for ${checkedKind} ${workId}.`);
      },
      listAssets: async (profileId, kind, id) => {
        const pid = requireSafeId(profileId, 'profileId');
        const checkedKind = requireWorkKind(kind);
        const workId = requireSafeId(id, 'id');
        for (const where of WORK_PLACES) {
          const found = workPlace(pid, checkedKind, where).get(workId);
          if (found !== undefined) return [...found.assets.keys()].toSorted();
        }
        throw new BridgeError('not-found', `No ${checkedKind} ${workId}.`);
      },
      readAsset: async (profileId, kind, id, assetId) => {
        const pid = requireSafeId(profileId, 'profileId');
        const checkedKind = requireWorkKind(kind);
        const workId = requireSafeId(id, 'id');
        const checkedAsset = requireSafeId(assetId, 'assetId');
        for (const where of WORK_PLACES) {
          const found = workPlace(pid, checkedKind, where).get(workId)?.assets.get(checkedAsset);
          if (found !== undefined) {
            return (options.strictPng === true ? assertStoredWorkAsset(found, checkedAsset) : found).slice();
          }
        }
        throw new BridgeError('not-found', `No asset ${checkedAsset} for ${checkedKind} ${workId}.`);
      },
      copy: async (profileId, kind, id, destinationId = `work-${nextWorkId++}`) => {
        const pid = requireSafeId(profileId, 'profileId');
        const checkedKind = requireWorkKind(kind);
        const workId = requireSafeId(id, 'id');
        const copyId = requireCopyId(workId, destinationId);
        const existing = workPlace(pid, checkedKind, 'saved').get(copyId);
        if (existing !== undefined) return workSummary(copyId, existing);
        if (isDeletedWork(pid, checkedKind, copyId)) {
          throw new BridgeError('not-found', `Work ${copyId} was deleted.`);
        }
        const source = workPlace(pid, checkedKind, 'saved').get(workId);
        if (source === undefined) throw new BridgeError('not-found', `No ${checkedKind} ${workId} saved.`);
        const copiedAssets = new Map<string, Uint8Array>();
        for (const [assetId, bytes] of source.assets) copiedAssets.set(assetId, bytes.slice());
        const copy: StoredWork = {
          kind: checkedKind,
          data: source.data,
          thumbnail: source.thumbnail.slice(),
          assets: copiedAssets,
          updatedAt: now(),
        };
        workPlace(pid, checkedKind, 'saved').set(copyId, copy);
        return workSummary(copyId, copy);
      },
      trash: async (profileId, kind, id, deletionId) => {
        const pid = requireSafeId(profileId, 'profileId');
        const checkedKind = requireWorkKind(kind);
        const workId = requireSafeId(id, 'id');
        if (deletionId !== undefined) requireSafeId(deletionId, 'deletionId');
        const source = workPlace(pid, checkedKind, 'saved').get(workId);
        if (source === undefined) throw new BridgeError('not-found', `No ${checkedKind} ${workId} saved.`);
        workPlace(pid, checkedKind, 'saved').delete(workId);
        workPlace(pid, checkedKind, 'trash').set(workId, {
          ...source,
          ...(deletionId !== undefined ? { deletionId } : {}),
        });
      },
      restore: async (profileId, kind, id) => {
        const pid = requireSafeId(profileId, 'profileId');
        const checkedKind = requireWorkKind(kind);
        const workId = requireSafeId(id, 'id');
        const from: WorkPlace = workPlace(pid, checkedKind, 'trash').has(workId) ? 'trash' : 'deleted';
        const source = workPlace(pid, checkedKind, from).get(workId);
        if (source === undefined) throw new BridgeError('not-found', `No deleted ${checkedKind} ${workId}.`);
        const { deletedAt: _, deletedSeq: __, deletionId: ___, ...restored } = source;
        workPlace(pid, checkedKind, from).delete(workId);
        workPlace(pid, checkedKind, 'saved').set(workId, restored);
        return workSummary(workId, restored);
      },
      purge: async (profileId, kind, id, deletionId) => {
        const pid = requireSafeId(profileId, 'profileId');
        const checkedKind = requireWorkKind(kind);
        const workId = requireSafeId(id, 'id');
        if (deletionId !== undefined) requireSafeId(deletionId, 'deletionId');
        const source = workPlace(pid, checkedKind, 'trash').get(workId);
        if (source === undefined) throw new BridgeError('not-found', `No ${checkedKind} ${workId} in trash.`);
        if (source.deletionId !== deletionId) return;
        workPlace(pid, checkedKind, 'trash').delete(workId);
        workPlace(pid, checkedKind, 'deleted').set(workId, {
          ...source,
          deletedAt: now(),
          deletedSeq: nextDeletedSeq++,
        });
        pruneDeleted(pid);
      },
    },
    window,
    output: {
      exportPicture: () => notConfigured('output.exportPicture'),
      exportPictures: () => notConfigured('output.exportPictures'),
      printPicture: () => notConfigured('output.printPicture'),
    },
    support: {
      details: async () => 'Wild Kids - Computers 0.0.0, linux\n',
      copyDetails: () => notConfigured('support.copyDetails'),
    },
    backup: {
      save: () => notConfigured('backup.save'),
      open: () => notConfigured('backup.open'),
    },
  };

  return {
    bridge,
    documents,
    backups,
    setAside,
    calls,
    heldWrites,
    holdWrites: () => {
      holding = true;
    },
    heldWritesReach: (count) =>
      new Promise<void>((resolve) => {
        if (heldWrites.length >= count) resolve();
        else heldWaiters.push({ count, resolve });
      }),
    resumeWrites: () => {
      holding = false;
      for (const write of heldWrites) write.release();
    },
    failNext: (operation, target, error) => {
      failures.set(`${operation} ${target}`, [...(failures.get(`${operation} ${target}`) ?? []), error]);
    },
    pictureIds: (profileId, where) => [...place(profileId, where).keys()],
  };
}
