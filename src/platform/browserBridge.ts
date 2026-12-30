import {
  BridgeError,
  comparePictureSummaries,
  type CopyResult,
  type OsFamily,
  type PictureFile,
  type PictureSummary,
  type PlatformBridge,
  type WindowState,
  type WorkSummary,
  compareWorkSummaries,
} from '../core/platform/bridge.ts';
import {
  documentIds,
  isPicturePlace,
  lastGoodFileName,
  newerFileToTakeBack,
  numberedFileName,
  profileDocumentPrefix,
  setAsideFileName,
  type PicturePlace,
  type DocumentName,
  type SetAsideTag,
  type WorkKind,
  type WorkPlace,
} from '../core/platform/names.ts';
import { expiredDeletions, keepsReplacedVersion, MAX_RECENTLY_DELETED_BYTES } from '../core/platform/retention.ts';
import {
  assertStoredDocumentText,
  assertStoredPng,
  assertStoredWorkAsset,
  assertStoredWorkData,
  requireBackupBytes,
  requireBoolean,
  requireCopyId,
  requireDocumentName,
  requireDocumentText,
  requireDocumentVersion,
  requireExportedPictures,
  requireExportFileStem,
  requireInputPng,
  requirePictureFile,
  requirePicturePlace,
  requireSafeId,
  requireSavePictureInput,
  requireSaveWorkInput,
  requireWorkKind,
  requireWorkPlace,
} from '../core/platform/validation.ts';
import { testInfoSchema, type TestInfo } from '../core/platform/testInfo.ts';
import { deviceTraits } from './deviceTraits.ts';
import { MAX_BACKUP_BYTES } from '../core/platform/limits.ts';
import { createSupportLog, recordFailures, systemLabel } from '../core/platform/supportLog.ts';
import { datedFileStem } from '../core/storage/backup.ts';
import { resolveWorkAssets, validateWork } from '../core/storage/works.ts';
import { writeZip } from '../core/storage/zip.ts';

const DATABASE_NAME = 'wild-kids-computers';
const DATABASE_VERSION = 3;
const DOCUMENTS = 'documents';
/** Legacy v1 store that combined metadata and full PNG bytes. Deleted during upgrade to v2. */
const LEGACY_PICTURES = 'pictures';
const PICTURE_META = 'pictureMeta';
const PICTURE_BLOBS = 'pictureBlobs';
const WORK_META = 'workMeta';
const WORK_BLOBS = 'workBlobs';
const BY_PROFILE = 'byProfile';
const SUPPORT_LOG_KEY = 'wkc-support-log';

interface DocumentRecord {
  text: string;
}

interface LegacyPictureRecord {
  profileId: string;
  id: string;
  place: PicturePlace;
  png: Uint8Array;
  thumbnail: Uint8Array;
  updatedAt: number;
}

function isLegacyPictureRecord(value: unknown): value is LegacyPictureRecord {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof Reflect.get(value, 'profileId') === 'string' &&
    typeof Reflect.get(value, 'id') === 'string' &&
    isPicturePlace(Reflect.get(value, 'place')) &&
    Reflect.get(value, 'png') instanceof Uint8Array &&
    Reflect.get(value, 'thumbnail') instanceof Uint8Array &&
    typeof Reflect.get(value, 'updatedAt') === 'number'
  );
}

interface PictureMetaRecord {
  deletionId?: string;
  profileId: string;
  id: string;
  place: PicturePlace;
  updatedAt: number;
  /** Set while recently deleted, with the deletion sequence and byte size it holds. */
  deletedAt?: number;
  deletedSeq?: number;
  size?: number;
}

interface PictureBlobRecord {
  profileId: string;
  id: string;
  file: PictureFile;
  bytes: Uint8Array;
}

interface WorkMetaRecord {
  deletionId?: string;
  profileId: string;
  kind: WorkKind;
  id: string;
  place: WorkPlace;
  updatedAt: number;
  deletedAt?: number;
  deletedSeq?: number;
  size: number;
  /** Byte length of each stored blob keyed by `WorkBlobRecord.file`, so saves and purges skip reading blobs. */
  blobSizes?: Record<string, number>;
}

interface WorkBlobRecord {
  profileId: string;
  kind: WorkKind;
  id: string;
  /** 'data' (UTF-8 encoded JSON), 'thumbnail', or `asset:<assetId>`. */
  file: string;
  bytes: Uint8Array;
}

const WORK_ASSET_PREFIX = 'asset:';
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true });

function workBlobRange(pid: string, kind: WorkKind, id: string): IDBKeyRange {
  return IDBKeyRange.bound([pid, kind, id], [pid, kind, id, '\uFFFF']);
}

function workValidationCode(reason: 'invalid' | 'future-version' | 'too-large' | 'asset-mismatch') {
  return reason === 'too-large' ? ('too-large' as const) : ('invalid-argument' as const);
}

function sumBlobSizes(blobSizes: Readonly<Record<string, number>>): number {
  let total = 0;
  for (const bytes of Object.values(blobSizes)) total += bytes;
  return total;
}

function assetIdsFromKeys(keys: readonly IDBValidKey[], pid: string, kind: WorkKind, id: string): string[] {
  const assets: string[] = [];
  for (const key of keys) {
    if (
      Array.isArray(key) &&
      key[0] === pid &&
      key[1] === kind &&
      key[2] === id &&
      typeof key[3] === 'string' &&
      key[3].startsWith(WORK_ASSET_PREFIX)
    ) {
      assets.push(key[3].slice(WORK_ASSET_PREFIX.length));
    }
  }
  return assets.toSorted();
}

function isValidStoredSize(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

export interface BrowserBridgeOptions {
  indexedDB: IDBFactory;
  /** The page the bridge runs in, for fullscreen, downloads, and printing. */
  window: Window;
  appVersion: string;
  now?: () => number;
  newId?: () => string;
  /** The recently deleted size cap per profile. Tests lower it. */
  maxDeletedBytes?: number;
  /** What a native host does instead of a browser download, chooser, or print dialog. */
  native?: Pick<PlatformBridge, 'output' | 'backup'>;
}

function idbError(error: DOMException | null | undefined, fallback: string): BridgeError {
  if (error?.name === 'QuotaExceededError') {
    return new BridgeError('storage-full', error.message || 'Browser storage is full.');
  }
  return new BridgeError('io', error?.message ?? fallback);
}

function request<T>(pending: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    pending.addEventListener('success', () => resolve(pending.result));
    pending.addEventListener('error', () => reject(idbError(pending.error, 'IndexedDB failed.')));
  });
}

interface IdbRecordRequest {
  readonly result: unknown;
  readonly error: DOMException | null;
  addEventListener(type: 'success' | 'error', listener: () => void): void;
}

/** Reads an untyped IndexedDB get/getAll request as the caller's store record type. */
function requestRecord<T>(pending: IdbRecordRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    pending.addEventListener('success', () => {
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- IndexedDB get/getAll requests return untyped any; callers match the store schema
      resolve(pending.result as T);
    });
    pending.addEventListener('error', () => reject(idbError(pending.error, 'IndexedDB failed.')));
  });
}

function done(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.addEventListener('complete', () => resolve());
    const fail = () => reject(idbError(transaction.error, 'IndexedDB transaction failed.'));
    transaction.addEventListener('error', fail);
    transaction.addEventListener('abort', fail);
  });
}

function openDatabase(factory: IDBFactory, onReset: () => void): Promise<IDBDatabase> {
  let opening: IDBOpenDBRequest;
  try {
    opening = factory.open(DATABASE_NAME, DATABASE_VERSION);
  } catch (error) {
    return Promise.reject(new BridgeError('io', error instanceof Error ? error.message : 'IndexedDB could not open.'));
  }
  opening.addEventListener('upgradeneeded', () => {
    const db = opening.result;
    const tx = opening.transaction;
    if (!db.objectStoreNames.contains(DOCUMENTS)) db.createObjectStore(DOCUMENTS);
    const meta = db.objectStoreNames.contains(PICTURE_META)
      ? tx?.objectStore(PICTURE_META)
      : (() => {
          const store = db.createObjectStore(PICTURE_META, { keyPath: ['profileId', 'id'] });
          store.createIndex(BY_PROFILE, 'profileId');
          return store;
        })();
    const blobs = db.objectStoreNames.contains(PICTURE_BLOBS)
      ? tx?.objectStore(PICTURE_BLOBS)
      : (() => {
          const store = db.createObjectStore(PICTURE_BLOBS, { keyPath: ['profileId', 'id', 'file'] });
          store.createIndex(BY_PROFILE, 'profileId');
          return store;
        })();
    if (!db.objectStoreNames.contains(WORK_META)) {
      db.createObjectStore(WORK_META, { keyPath: ['profileId', 'kind', 'id'] }).createIndex(BY_PROFILE, 'profileId');
    }
    if (!db.objectStoreNames.contains(WORK_BLOBS)) {
      db.createObjectStore(WORK_BLOBS, { keyPath: ['profileId', 'kind', 'id', 'file'] }).createIndex(
        BY_PROFILE,
        'profileId',
      );
    }
    if (db.objectStoreNames.contains(LEGACY_PICTURES) && tx !== null && meta !== undefined && blobs !== undefined) {
      const legacy = tx.objectStore(LEGACY_PICTURES);
      const cursorRequest = legacy.openCursor();
      cursorRequest.addEventListener('success', () => {
        const cursor = cursorRequest.result;
        if (cursor === null) {
          db.deleteObjectStore(LEGACY_PICTURES);
          return;
        }
        const value: unknown = cursor.value;
        if (!isLegacyPictureRecord(value)) {
          cursor.continue();
          return;
        }
        const record = value;
        meta.put({
          profileId: record.profileId,
          id: record.id,
          place: record.place,
          updatedAt: record.updatedAt,
        } satisfies PictureMetaRecord);
        blobs.put({
          profileId: record.profileId,
          id: record.id,
          file: 'picture',
          bytes: record.png,
        } satisfies PictureBlobRecord);
        blobs.put({
          profileId: record.profileId,
          id: record.id,
          file: 'thumbnail',
          bytes: record.thumbnail,
        } satisfies PictureBlobRecord);
        cursor.continue();
      });
    }
  });
  return new Promise<IDBDatabase>((resolve, reject) => {
    let settled = false;
    opening.addEventListener('success', () => {
      const db = opening.result;
      if (settled) {
        db.close();
        return;
      }
      settled = true;
      db.addEventListener('close', onReset);
      db.addEventListener('versionchange', () => {
        onReset();
        db.close();
      });
      resolve(db);
    });
    opening.addEventListener('error', () => {
      if (settled) return;
      settled = true;
      reject(idbError(opening.error, 'IndexedDB failed to open.'));
    });
    opening.addEventListener('blocked', () => {
      if (settled) return;
      settled = true;
      reject(new BridgeError('io', 'IndexedDB upgrade is blocked by another open tab.'));
    });
  });
}

function osFamilyFromPlatform(platform: string): OsFamily {
  if (/mac|iphone|ipad/i.test(platform)) return 'mac';
  if (/win/i.test(platform)) return 'windows';
  return 'linux';
}

/** The system version an iPhone, iPad, or Android browser reports. Others report none worth keeping. */
function systemVersion(userAgent: string | undefined): string {
  return /(?:OS|Android) (\d+(?:[._]\d+)*)/.exec(userAgent ?? '')?.[1] ?? '';
}

function toSummary(record: PictureMetaRecord): PictureSummary {
  const summary: PictureSummary = { id: record.id, updatedAt: record.updatedAt };
  if (record.deletionId !== undefined) summary.deletionId = record.deletionId;
  if (record.deletedAt !== undefined) summary.deletedAt = record.deletedAt;
  return summary;
}

/** A trashed or recently deleted picture: saving under its id would undo the delete. */
function isDeleted(record: PictureMetaRecord | undefined): boolean {
  return record?.place === 'trash' || record?.place === 'deleted';
}

function toWorkSummary(record: WorkMetaRecord): WorkSummary {
  const summary: WorkSummary = { id: record.id, kind: record.kind, updatedAt: record.updatedAt };
  if (record.deletionId !== undefined) summary.deletionId = record.deletionId;
  if (record.deletedAt !== undefined) summary.deletedAt = record.deletedAt;
  return summary;
}

function isDeletedWork(record: WorkMetaRecord | undefined): boolean {
  return record?.place === 'trash' || record?.place === 'deleted';
}

function generateId(crypto: Crypto): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function isInvalidStateError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && Reflect.get(error, 'name') === 'InvalidStateError';
}

function errorMessage(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error !== null) {
    const message: unknown = Reflect.get(error, 'message');
    if (typeof message === 'string' && message.length > 0) return message;
  }
  return fallback;
}

/**
 * Copies `text` through the page's own copy event. It listens first, on the window, and stops the
 * event there, so the app's toy clipboard guard does not empty it.
 */
function copyByEvent(page: Window, text: string): CopyResult {
  let copied = false;
  const write = (event: ClipboardEvent) => {
    if (event.clipboardData === null) return;
    event.stopImmediatePropagation();
    event.preventDefault();
    event.clipboardData.setData('text/plain', text);
    copied = true;
  };
  page.addEventListener('copy', write, true);
  try {
    // oxlint-disable-next-line typescript/no-deprecated -- triggers a synchronous copy event so the capture listener writes text without touching async Clipboard API permissions
    page.document.execCommand('copy');
  } finally {
    page.removeEventListener('copy', write, true);
  }
  return copied ? 'copied' : 'failed';
}

/**
 * The browser build's counterpart of WKC_TEST_INFO: `?wkc-test&wkc-seed=7` pins the round seed,
 * so an end-to-end test sees the same question every run. `&wkc-seeds=make-ten:9,mazes:4` pins one
 * activity's seed ahead of it.
 */
function queryTestInfo(search: string): { test?: TestInfo } {
  const query = new URLSearchParams(search);
  if (!query.has('wkc-test') || !query.has('wkc-seed')) return {};
  const each = query
    .get('wkc-seeds')
    ?.split(',')
    .flatMap((pair) => {
      const [id, seed] = pair.split(':');
      return id === undefined ? [] : ([[id, Number(seed)]] as const);
    });
  const seeds: Record<string, number> = {};
  for (const [id, seed] of each ?? []) seeds[id] = seed;
  const parsed = testInfoSchema.safeParse({
    seed: Number(query.get('wkc-seed')),
    ...(each === undefined ? {} : { seeds }),
  });
  return parsed.success ? { test: parsed.data } : {};
}

/** Next monotonic deletion sequence across pictures and works of this profile, from metadata only. */
async function nextDeletionSeq(
  picMetaStore: IDBObjectStore,
  workMetaStore: IDBObjectStore,
  pid: string,
): Promise<number> {
  const [picRecords, workRecords] = await Promise.all([
    requestRecord<PictureMetaRecord[]>(picMetaStore.index(BY_PROFILE).getAll(pid)),
    requestRecord<WorkMetaRecord[]>(workMetaStore.index(BY_PROFILE).getAll(pid)),
  ]);
  let maxSeq = 0;
  for (const record of picRecords) {
    if (
      typeof record.deletedSeq === 'number' &&
      Number.isSafeInteger(record.deletedSeq) &&
      record.deletedSeq > maxSeq
    ) {
      maxSeq = record.deletedSeq;
    }
  }
  for (const record of workRecords) {
    if (
      typeof record.deletedSeq === 'number' &&
      Number.isSafeInteger(record.deletedSeq) &&
      record.deletedSeq > maxSeq
    ) {
      maxSeq = record.deletedSeq;
    }
  }
  return maxSeq + 1;
}

/**
 * The PlatformBridge over IndexedDB, for the static browser build. It enforces the same names,
 * caps, and signatures as the Electron build, so the contract suite passes against both.
 */
export function createBrowserBridge(options: BrowserBridgeOptions): PlatformBridge {
  const page = options.window;
  const now = options.now ?? Date.now;
  const newId = options.newId ?? (() => generateId(page.crypto));
  let database: Promise<IDBDatabase> | undefined;
  let persistenceRequested = false;
  let kioskLock = false;
  const maxDeletedBytes = options.maxDeletedBytes ?? MAX_RECENTLY_DELETED_BYTES;
  /** Gallery pictures read in full since their last save, as `<profile>/<id>`. */
  const opened = new Set<string>();
  const log = createSupportLog({
    store: {
      read: () => page.localStorage.getItem(SUPPORT_LOG_KEY) ?? '',
      write: (text) => page.localStorage.setItem(SUPPORT_LOG_KEY, text),
    },
    appVersion: options.appVersion,
    system: systemLabel(osFamilyFromPlatform(page.navigator.platform), systemVersion(page.navigator.userAgent)),
    now,
  });
  log.record({ event: 'started' });
  // Only that something failed. An error's message could quote what a child typed.
  page.addEventListener('error', () => log.record({ event: 'page-error' }));
  page.addEventListener('unhandledrejection', () => log.record({ event: 'page-error' }));

  function clearDatabase(expected?: Promise<IDBDatabase>): void {
    if (expected === undefined || database === expected) database = undefined;
  }

  function getDatabase(): Promise<IDBDatabase> {
    if (database === undefined) {
      const opening = openDatabase(options.indexedDB, () => clearDatabase(opening));
      opening.catch(() => clearDatabase(opening));
      database = opening;
    }
    return database;
  }

  async function transaction(stores: string[], mode: IDBTransactionMode): Promise<IDBTransaction> {
    if (!persistenceRequested) {
      persistenceRequested = true;
      void page.navigator?.storage?.persist?.().catch(() => undefined);
    }
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const opening = getDatabase();
      const db = await opening;
      try {
        return db.transaction(stores, mode);
      } catch (error) {
        clearDatabase(opening);
        if (attempt === 0 && isInvalidStateError(error)) continue;
        throw new BridgeError('io', errorMessage(error, 'IndexedDB transaction could not start.'));
      }
    }
    throw new BridgeError('io', 'IndexedDB transaction could not start.');
  }

  /** Runs a readwrite transaction and aborts it on any thrown error so partial writes never commit. */
  async function runWriteTx<T>(stores: string[], body: (tx: IDBTransaction) => Promise<T>): Promise<T> {
    const tx = await transaction(stores, 'readwrite');
    try {
      const result = await body(tx);
      await done(tx);
      return result;
    } catch (error) {
      try {
        tx.abort();
      } catch {
        // Transaction may already be aborted or finished.
      }
      throw error;
    }
  }

  /** Destroys deleted pictures and works past the age limit or shared size cap, returning survivors. */
  async function pruneDeletedAll(pid: string): Promise<{ pictures: PictureSummary[]; works: WorkSummary[] }> {
    return runWriteTx([PICTURE_META, PICTURE_BLOBS, WORK_META, WORK_BLOBS], async (tx) => {
      const metaStore = tx.objectStore(PICTURE_META);
      const workMetaStore = tx.objectStore(WORK_META);
      const [picRecords, workRecords] = await Promise.all([
        requestRecord<PictureMetaRecord[]>(metaStore.index(BY_PROFILE).getAll(pid)),
        requestRecord<WorkMetaRecord[]>(workMetaStore.index(BY_PROFILE).getAll(pid)),
      ]);
      const deletedPics = picRecords.filter((record) => record.place === 'deleted');
      const deletedWorks = workRecords.filter((record) => record.place === 'deleted');
      const time = now();
      let hasUnknownSize = false;
      const items: Array<{ id: string; deletedAt: number; deletedSeq: number; bytes: number }> = [];
      for (const record of deletedPics) {
        const bytes = record.size ?? 0;
        if (!isValidStoredSize(bytes)) {
          hasUnknownSize = true;
          continue;
        }
        items.push({
          id: `p:${record.id}`,
          deletedAt: record.deletedAt ?? time,
          deletedSeq: record.deletedSeq ?? 0,
          bytes,
        });
      }
      for (const record of deletedWorks) {
        if (!isValidStoredSize(record.size)) {
          hasUnknownSize = true;
          continue;
        }
        items.push({
          id: `w:${record.kind}:${record.id}`,
          deletedAt: record.deletedAt ?? time,
          deletedSeq: record.deletedSeq ?? 0,
          bytes: record.size,
        });
      }
      const cap = hasUnknownSize ? Number.POSITIVE_INFINITY : maxDeletedBytes;
      const expired = new Set(expiredDeletions(items, time, cap));
      const blobs = tx.objectStore(PICTURE_BLOBS);
      const survivingPics: PictureSummary[] = [];
      for (const record of deletedPics) {
        if (expired.has(`p:${record.id}`)) {
          metaStore.delete([pid, record.id]);
          blobs.delete([pid, record.id, 'picture']);
          blobs.delete([pid, record.id, 'thumbnail']);
        } else {
          survivingPics.push(toSummary(record));
        }
      }
      const workBlobs = tx.objectStore(WORK_BLOBS);
      const survivingWorks: WorkSummary[] = [];
      for (const record of deletedWorks) {
        if (expired.has(`w:${record.kind}:${record.id}`)) {
          workMetaStore.delete([pid, record.kind, record.id]);
          workBlobs.delete(workBlobRange(pid, record.kind, record.id));
        } else {
          survivingWorks.push(toWorkSummary(record));
        }
      }
      return { pictures: survivingPics, works: survivingWorks };
    });
  }

  async function pruneDeleted(pid: string): Promise<PictureSummary[]> {
    return (await pruneDeletedAll(pid)).pictures;
  }

  /**
   * Before a save overwrites a gallery picture, copies the version worth keeping to recently
   * deleted. It commits on its own, so a full quota here never stops the new save.
   */
  async function keepReplacedVersion(pid: string, picId: string, png: Uint8Array): Promise<void> {
    const kept = await runWriteTx([PICTURE_META, PICTURE_BLOBS, WORK_META], async (tx) => {
      const metaStore = tx.objectStore(PICTURE_META);
      const workMetaStore = tx.objectStore(WORK_META);
      const blobs = tx.objectStore(PICTURE_BLOBS);
      const current = await requestRecord<PictureMetaRecord | undefined>(metaStore.get([pid, picId]));
      if (current?.place !== 'gallery') return false;
      const before = await requestRecord<PictureBlobRecord | undefined>(blobs.get([pid, picId, 'picture']));
      const wasOpened = opened.has(`${pid}/${picId}`);
      if (before === undefined || !keepsReplacedVersion({ opened: wasOpened, before: before.bytes, after: png })) {
        return false;
      }
      const thumbnail = await requestRecord<PictureBlobRecord | undefined>(blobs.get([pid, picId, 'thumbnail']));
      const deletedSeq = await nextDeletionSeq(metaStore, workMetaStore, pid);
      const id = newId();
      metaStore.put({
        profileId: pid,
        id,
        place: 'deleted',
        updatedAt: current.updatedAt,
        deletedAt: now(),
        deletedSeq,
        size: before.bytes.length + (thumbnail?.bytes.length ?? 0),
      } satisfies PictureMetaRecord);
      blobs.put({ ...before, id } satisfies PictureBlobRecord);
      if (thumbnail !== undefined) blobs.put({ ...thumbnail, id } satisfies PictureBlobRecord);
      return true;
    });
    if (kept) await pruneDeleted(pid);
  }

  function windowState(): WindowState {
    return { fullscreen: page.document.fullscreenElement !== null, kioskLock };
  }

  async function setFullscreen(on: boolean): Promise<void> {
    const doc = page.document;
    try {
      if (on && doc.fullscreenElement === null) await doc.documentElement.requestFullscreen();
      if (!on && doc.fullscreenElement !== null) await doc.exitFullscreen();
    } catch {
      // A browser allows fullscreen only after a user gesture. Without one the page stays as is.
    }
  }

  /** Moves a record to a set-aside key beside it that is not taken yet. */
  async function moveAside(store: IDBObjectStore, key: string, tag: SetAsideTag): Promise<boolean> {
    const record = await requestRecord<DocumentRecord | undefined>(store.get(key));
    if (record === undefined) return false;
    const stamp = now();
    let attempt = 0;
    while ((await request(store.count(setAsideFileName(key, stamp, attempt, tag)))) > 0) attempt += 1;
    store.put(record, setAsideFileName(key, stamp, attempt, tag));
    store.delete(key);
    return true;
  }

  /** Puts back a set-aside newer record this version can now read, keeping what it replaces. */
  async function takeBackNewer(key: string, upTo: number): Promise<void> {
    const prefix = `${key}.newer-v`;
    const look = await transaction([DOCUMENTS], 'readonly');
    const beside = await request(look.objectStore(DOCUMENTS).getAllKeys(IDBKeyRange.bound(prefix, `${prefix}\uFFFF`)));
    const newer = newerFileToTakeBack(
      key,
      beside.filter((other) => typeof other === 'string'),
      upTo,
    );
    if (newer === null) return;
    const tx = await transaction([DOCUMENTS], 'readwrite');
    const store = tx.objectStore(DOCUMENTS);
    const record = await requestRecord<DocumentRecord | undefined>(store.get(newer));
    if (record === undefined) return;
    await moveAside(store, key, 'replaced');
    store.put(record, key);
    store.delete(newer);
    await done(tx);
  }

  async function readRecord(key: string, label: DocumentName): Promise<string | null> {
    const tx = await transaction([DOCUMENTS], 'readonly');
    const record = await requestRecord<DocumentRecord | undefined>(tx.objectStore(DOCUMENTS).get(key));
    if (record === undefined) return null;
    return assertStoredDocumentText(label, record.text);
  }

  /** The download has started by the time the click returns. A browser cannot report cancel. */
  function download(bytes: Uint8Array, type: string, name: string): void {
    const url = URL.createObjectURL(new Blob([bytes.slice()], { type }));
    const link = page.document.createElement('a');
    link.href = url;
    link.download = name;
    page.document.body.append(link);
    link.click();
    link.remove();
    page.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  const bridge: PlatformBridge = {
    info: async () => ({
      ...deviceTraits(page, 'browser'),
      os: osFamilyFromPlatform(page.navigator.platform),
      appVersion: options.appVersion,
      isElectron: false,
      ...queryTestInfo(page.location.search),
    }),

    documents: {
      async read(name, upTo) {
        const key = requireDocumentName(name);
        const version = requireDocumentVersion(upTo);
        if (version !== undefined) await takeBackNewer(key, version);
        return readRecord(key, key);
      },

      async readBackup(name) {
        const key = requireDocumentName(name);
        return readRecord(lastGoodFileName(key), key);
      },

      async write(name, text) {
        const key = requireDocumentName(name);
        const checked = requireDocumentText(key, text);
        const tx = await transaction([DOCUMENTS], 'readwrite');
        const store = tx.objectStore(DOCUMENTS);
        store.put({ text: checked } satisfies DocumentRecord, key);
        store.put({ text: checked } satisfies DocumentRecord, lastGoodFileName(key));
        await done(tx);
      },

      async setAside(name, newerVersion) {
        const key = requireDocumentName(name);
        const version = requireDocumentVersion(newerVersion);
        const tx = await transaction([DOCUMENTS], 'readwrite');
        const moved = await moveAside(
          tx.objectStore(DOCUMENTS),
          key,
          version === undefined ? 'corrupt' : `newer-v${version}`,
        );
        if (moved) {
          await done(tx);
          log.record({ event: 'data-set-aside', document: key, newerVersion: version });
        }
        return moved;
      },

      async activities(profileId) {
        const prefix = `${profileDocumentPrefix(requireSafeId(profileId, 'profileId'))}activity/`;
        const tx = await transaction([DOCUMENTS], 'readonly');
        const keys = await request(tx.objectStore(DOCUMENTS).getAllKeys(IDBKeyRange.bound(prefix, `${prefix}\uFFFF`)));
        // Set-aside records share the prefix. documentIds leaves their names out.
        const names = keys.flatMap((key) => (typeof key === 'string' ? [key.slice(prefix.length)] : []));
        return documentIds(names, '');
      },

      async removeProfile(profileId) {
        const id = requireSafeId(profileId, 'profileId');
        const prefix = profileDocumentPrefix(id);
        for (const key of opened) {
          if (key.startsWith(`${id}/`)) opened.delete(key);
        }
        const tx = await transaction([DOCUMENTS, PICTURE_META, PICTURE_BLOBS, WORK_META, WORK_BLOBS], 'readwrite');
        tx.objectStore(DOCUMENTS).delete(IDBKeyRange.bound(prefix, `${prefix}\uFFFF`));
        const meta = tx.objectStore(PICTURE_META);
        const metaKeys = await request(meta.index(BY_PROFILE).getAllKeys(id));
        for (const key of metaKeys) meta.delete(key);
        const blobs = tx.objectStore(PICTURE_BLOBS);
        const blobKeys = await request(blobs.index(BY_PROFILE).getAllKeys(id));
        for (const key of blobKeys) blobs.delete(key);
        const workMeta = tx.objectStore(WORK_META);
        for (const key of await request(workMeta.index(BY_PROFILE).getAllKeys(id))) workMeta.delete(key);
        const workBlobs = tx.objectStore(WORK_BLOBS);
        for (const key of await request(workBlobs.index(BY_PROFILE).getAllKeys(id))) workBlobs.delete(key);
        await done(tx);
      },
    },

    pictures: {
      async save(profileId, input) {
        const pid = requireSafeId(profileId, 'profileId');
        const checked = requireSavePictureInput(input);
        const pictureId = requireSafeId(checked.id ?? newId(), 'id');
        // Snapshot bytes synchronously before any await so caller transfers/mutations cannot corrupt storage.
        const pngSnapshot = checked.png.slice();
        const thumbSnapshot = checked.thumbnail.slice();
        if (checked.id !== undefined) {
          try {
            await keepReplacedVersion(pid, pictureId, pngSnapshot);
          } catch (error) {
            // Keeping the old version is extra. The new painting must still be saved.
            console.error('Could not keep the replaced picture.', errorMessage(error, 'Unknown error.'));
          }
        }
        // Check and write in one readwrite transaction so a concurrent trash cannot race with save.
        const meta = await runWriteTx([PICTURE_META, PICTURE_BLOBS], async (tx) => {
          const metaStore = tx.objectStore(PICTURE_META);
          if (checked.id !== undefined) {
            const existing = await requestRecord<PictureMetaRecord | undefined>(metaStore.get([pid, pictureId]));
            if (isDeleted(existing)) {
              throw new BridgeError('not-found', `Picture ${pictureId} was deleted.`);
            }
          }
          const updatedAt = checked.updatedAt ?? now();
          const nextMeta: PictureMetaRecord = { profileId: pid, id: pictureId, place: 'gallery', updatedAt };
          const blobStore = tx.objectStore(PICTURE_BLOBS);
          try {
            metaStore.put(nextMeta);
            blobStore.put({
              profileId: pid,
              id: pictureId,
              file: 'picture',
              bytes: pngSnapshot,
            } satisfies PictureBlobRecord);
            blobStore.put({
              profileId: pid,
              id: pictureId,
              file: 'thumbnail',
              bytes: thumbSnapshot,
            } satisfies PictureBlobRecord);
          } catch (error) {
            tx.abort();
            throw error;
          }
          return nextMeta;
        });
        opened.delete(`${pid}/${pictureId}`);
        return toSummary(meta);
      },

      async list(profileId, place) {
        const id = requireSafeId(profileId, 'profileId');
        const where = requirePicturePlace(place);
        if (where === 'deleted') return (await pruneDeleted(id)).toSorted(comparePictureSummaries);
        const tx = await transaction([PICTURE_META], 'readonly');
        const records = await requestRecord<PictureMetaRecord[]>(
          tx.objectStore(PICTURE_META).index(BY_PROFILE).getAll(id),
        );
        return records
          .filter((record) => record.place === where)
          .map(toSummary)
          .toSorted(comparePictureSummaries);
      },

      async profiles() {
        const tx = await transaction([PICTURE_META], 'readonly');
        const keys = await request(tx.objectStore(PICTURE_META).getAllKeys());
        const ids = keys.map((key) => (Array.isArray(key) ? key[0] : null));
        return [...new Set(ids.filter((id) => typeof id === 'string'))].toSorted();
      },

      async read(profileId, id, file: PictureFile) {
        const kind = requirePictureFile(file);
        const pid = requireSafeId(profileId, 'profileId');
        const picId = requireSafeId(id, 'id');
        const tx = await transaction([PICTURE_BLOBS], 'readonly');
        const record = await requestRecord<PictureBlobRecord | undefined>(
          tx.objectStore(PICTURE_BLOBS).get([pid, picId, kind]),
        );
        if (record === undefined) throw new BridgeError('not-found', `No ${kind} for picture ${picId}.`);
        const bytes = assertStoredPng(record.bytes, kind, picId).slice();
        if (kind === 'picture') opened.add(`${pid}/${picId}`);
        return bytes;
      },

      async copy(profileId, id, destinationId = newId()) {
        const pid = requireSafeId(profileId, 'profileId');
        const picId = requireSafeId(id, 'id');
        const copyId = requireCopyId(picId, destinationId);
        // Check and create in the same transaction, even for concurrent retries from other tabs.
        const tx = await transaction([PICTURE_META, PICTURE_BLOBS], 'readwrite');
        const metaStore = tx.objectStore(PICTURE_META);
        const blobStore = tx.objectStore(PICTURE_BLOBS);
        const existing = await requestRecord<PictureMetaRecord | undefined>(metaStore.get([pid, copyId]));
        if (existing?.place === 'gallery') return toSummary(existing);
        if (existing !== undefined) {
          tx.abort();
          throw new BridgeError('not-found', `Picture ${copyId} was deleted.`);
        }
        const source = await requestRecord<PictureMetaRecord | undefined>(metaStore.get([pid, picId]));
        if (source?.place !== 'gallery') {
          tx.abort();
          throw new BridgeError('not-found', `No picture ${picId} in the gallery.`);
        }
        const [pngRecord, thumbRecord] = await Promise.all([
          requestRecord<PictureBlobRecord | undefined>(blobStore.get([pid, picId, 'picture'])),
          requestRecord<PictureBlobRecord | undefined>(blobStore.get([pid, picId, 'thumbnail'])),
        ]);
        if (pngRecord === undefined) {
          tx.abort();
          throw new BridgeError('not-found', `No picture ${picId} in the gallery.`);
        }
        let png: Uint8Array;
        let thumb: Uint8Array | null;
        try {
          png = assertStoredPng(pngRecord.bytes, 'picture', picId);
          thumb = thumbRecord === undefined ? null : assertStoredPng(thumbRecord.bytes, 'thumbnail', picId);
        } catch (error) {
          tx.abort();
          throw error;
        }
        const meta: PictureMetaRecord = { profileId: pid, id: copyId, place: 'gallery', updatedAt: now() };
        metaStore.put(meta);
        blobStore.put({
          profileId: pid,
          id: copyId,
          file: 'picture',
          bytes: png.slice(),
        } satisfies PictureBlobRecord);
        if (thumb !== null) {
          blobStore.put({
            profileId: pid,
            id: copyId,
            file: 'thumbnail',
            bytes: thumb.slice(),
          } satisfies PictureBlobRecord);
        }
        await done(tx);
        return toSummary(meta);
      },

      async trash(profileId, id, deletionId) {
        if (deletionId !== undefined) requireSafeId(deletionId, 'deletionId');
        const pid = requireSafeId(profileId, 'profileId');
        const picId = requireSafeId(id, 'id');
        const tx = await transaction([PICTURE_META], 'readwrite');
        const metaStore = tx.objectStore(PICTURE_META);
        const record = await requestRecord<PictureMetaRecord | undefined>(metaStore.get([pid, picId]));
        if (record?.place !== 'gallery') {
          tx.abort();
          throw new BridgeError('not-found', `No picture ${picId} in the gallery.`);
        }
        record.place = 'trash';
        if (deletionId !== undefined) record.deletionId = deletionId;
        metaStore.put(record);
        await done(tx);
      },

      async restore(profileId, id) {
        const pid = requireSafeId(profileId, 'profileId');
        const picId = requireSafeId(id, 'id');
        const tx = await transaction([PICTURE_META], 'readwrite');
        const metaStore = tx.objectStore(PICTURE_META);
        const record = await requestRecord<PictureMetaRecord | undefined>(metaStore.get([pid, picId]));
        if (record === undefined || !isDeleted(record)) {
          tx.abort();
          throw new BridgeError('not-found', `No deleted picture ${picId}.`);
        }
        const restored: PictureMetaRecord = {
          profileId: pid,
          id: picId,
          updatedAt: record.updatedAt,
          place: 'gallery',
        };
        metaStore.put(restored);
        await done(tx);
        return toSummary(restored);
      },

      async purge(profileId, id, deletionId) {
        if (deletionId !== undefined) requireSafeId(deletionId, 'deletionId');
        const pid = requireSafeId(profileId, 'profileId');
        const picId = requireSafeId(id, 'id');
        const purged = await runWriteTx([PICTURE_META, PICTURE_BLOBS, WORK_META], async (tx) => {
          const metaStore = tx.objectStore(PICTURE_META);
          const workMetaStore = tx.objectStore(WORK_META);
          const record = await requestRecord<PictureMetaRecord | undefined>(metaStore.get([pid, picId]));
          if (record?.place !== 'trash') {
            throw new BridgeError('not-found', `No picture ${picId} in the trash.`);
          }
          // Another tab can restore and delete the same picture before this offer expires.
          // Compare inside the write transaction. An untagged offer matches only untagged trash.
          if (record.deletionId !== deletionId) return false;
          const blobStore = tx.objectStore(PICTURE_BLOBS);
          const [picture, thumbnail, deletedSeq] = await Promise.all([
            requestRecord<PictureBlobRecord | undefined>(blobStore.get([pid, picId, 'picture'])),
            requestRecord<PictureBlobRecord | undefined>(blobStore.get([pid, picId, 'thumbnail'])),
            nextDeletionSeq(metaStore, workMetaStore, pid),
          ]);
          metaStore.put({
            profileId: pid,
            id: picId,
            place: 'deleted',
            updatedAt: record.updatedAt,
            deletedAt: now(),
            deletedSeq,
            size: (picture?.bytes.length ?? 0) + (thumbnail?.bytes.length ?? 0),
          } satisfies PictureMetaRecord);
          return true;
        });
        if (purged) await pruneDeleted(pid);
      },
    },

    works: {
      async save(profileId, kind, input) {
        const pid = requireSafeId(profileId, 'profileId');
        const checkedKind = requireWorkKind(kind);
        const checked = requireSaveWorkInput(checkedKind, input);
        const workId = requireSafeId(checked.id ?? newId(), 'id');
        // Snapshot every byte buffer synchronously before the first await.
        const dataBytes = textEncoder.encode(checked.data);
        const thumbnailBytes = checked.thumbnail.slice();
        const putSnapshots: Array<[string, Uint8Array]> = Object.entries(checked.putAssets ?? {}).map(
          ([assetId, bytes]) => [assetId, bytes.slice()],
        );
        const meta = await runWriteTx([WORK_META, WORK_BLOBS], async (tx) => {
          const metaStore = tx.objectStore(WORK_META);
          const blobStore = tx.objectStore(WORK_BLOBS);
          const range = workBlobRange(pid, checkedKind, workId);
          const [existing, existingKeys] = await Promise.all([
            requestRecord<WorkMetaRecord | undefined>(metaStore.get([pid, checkedKind, workId])),
            request<IDBValidKey[]>(blobStore.getAllKeys(range)),
          ]);
          if (checked.id !== undefined && isDeletedWork(existing)) {
            throw new BridgeError('not-found', `Work ${workId} was deleted.`);
          }
          const existingAssetIds = assetIdsFromKeys(existingKeys, pid, checkedKind, workId);
          const plan = resolveWorkAssets(
            checkedKind,
            checked.data,
            existingAssetIds,
            putSnapshots.map(([assetId]) => assetId),
          );
          if (!plan.ok) throw new BridgeError(workValidationCode(plan.reason), plan.detail);

          const finalSet = new Set(plan.assets);
          let rawBlobSizes: Record<string, number>;
          if (existing?.blobSizes !== undefined) {
            rawBlobSizes = { ...existing.blobSizes };
          } else {
            // Legacy v3 record created before blobSizes existed: measure only this work's blobs.
            const ownBlobs = await requestRecord<WorkBlobRecord[]>(blobStore.getAll(range));
            rawBlobSizes = {};
            for (const entry of ownBlobs) rawBlobSizes[entry.file] = entry.bytes.length;
          }
          const blobSizes: Record<string, number> = {
            data: dataBytes.length,
            thumbnail: thumbnailBytes.length,
          };
          for (const assetId of plan.keepFromStored) {
            const key = `${WORK_ASSET_PREFIX}${assetId}`;
            const size = rawBlobSizes[key];
            if (size !== undefined) blobSizes[key] = size;
          }
          for (const [assetId, bytes] of putSnapshots) blobSizes[`${WORK_ASSET_PREFIX}${assetId}`] = bytes.length;
          // Drop any stale asset key absent from finalSet as well.
          for (const key of Object.keys(rawBlobSizes)) {
            if (key.startsWith(WORK_ASSET_PREFIX) && !finalSet.has(key.slice(WORK_ASSET_PREFIX.length))) {
              delete blobSizes[key];
            }
          }

          const nextMeta: WorkMetaRecord = {
            profileId: pid,
            kind: checkedKind,
            id: workId,
            place: 'saved',
            updatedAt: checked.updatedAt ?? now(),
            size: sumBlobSizes(blobSizes),
            blobSizes,
          };
          // Issue every write together with synchronous abort so no queued request commits on error.
          try {
            blobStore.put({
              profileId: pid,
              kind: checkedKind,
              id: workId,
              file: 'data',
              bytes: dataBytes,
            } satisfies WorkBlobRecord);
            blobStore.put({
              profileId: pid,
              kind: checkedKind,
              id: workId,
              file: 'thumbnail',
              bytes: thumbnailBytes,
            } satisfies WorkBlobRecord);
            for (const [assetId, bytes] of putSnapshots) {
              blobStore.put({
                profileId: pid,
                kind: checkedKind,
                id: workId,
                file: `${WORK_ASSET_PREFIX}${assetId}`,
                bytes,
              } satisfies WorkBlobRecord);
            }
            for (const assetId of plan.dropFromStored) {
              blobStore.delete([pid, checkedKind, workId, `${WORK_ASSET_PREFIX}${assetId}`]);
            }
            metaStore.put(nextMeta);
          } catch (error) {
            tx.abort();
            throw error;
          }
          return nextMeta;
        });
        return toWorkSummary(meta);
      },

      async list(profileId, kind, place) {
        const pid = requireSafeId(profileId, 'profileId');
        const checkedKind = requireWorkKind(kind);
        const where = requireWorkPlace(place);
        if (where === 'deleted') {
          return {
            items: (await pruneDeletedAll(pid)).works
              .filter((item) => item.kind === checkedKind)
              .toSorted(compareWorkSummaries),
            unreadable: 0,
          };
        }
        const tx = await transaction([WORK_META], 'readonly');
        const records = await requestRecord<WorkMetaRecord[]>(tx.objectStore(WORK_META).index(BY_PROFILE).getAll(pid));
        return {
          items: records
            .filter((record) => record.kind === checkedKind && record.place === where)
            .map(toWorkSummary)
            .toSorted(compareWorkSummaries),
          unreadable: 0,
        };
      },

      async profiles() {
        const tx = await transaction([WORK_META], 'readonly');
        const keys = await request(tx.objectStore(WORK_META).getAllKeys());
        const ids = keys.map((key) => (Array.isArray(key) ? key[0] : null));
        return [...new Set(ids.filter((id) => typeof id === 'string'))].toSorted();
      },

      async readData(profileId, kind, id) {
        const pid = requireSafeId(profileId, 'profileId');
        const checkedKind = requireWorkKind(kind);
        const workId = requireSafeId(id, 'id');
        const tx = await transaction([WORK_BLOBS], 'readonly');
        const record = await requestRecord<WorkBlobRecord | undefined>(
          tx.objectStore(WORK_BLOBS).get([pid, checkedKind, workId, 'data']),
        );
        if (record === undefined) throw new BridgeError('not-found', `No ${checkedKind} ${workId}.`);
        try {
          return assertStoredWorkData(checkedKind, textDecoder.decode(record.bytes));
        } catch (error) {
          if (error instanceof BridgeError) throw error;
          throw new BridgeError('io', `The saved ${checkedKind} data is not valid UTF-8.`);
        }
      },

      async readThumbnail(profileId, kind, id) {
        const pid = requireSafeId(profileId, 'profileId');
        const checkedKind = requireWorkKind(kind);
        const workId = requireSafeId(id, 'id');
        const tx = await transaction([WORK_BLOBS], 'readonly');
        const record = await requestRecord<WorkBlobRecord | undefined>(
          tx.objectStore(WORK_BLOBS).get([pid, checkedKind, workId, 'thumbnail']),
        );
        if (record === undefined) {
          throw new BridgeError('not-found', `No thumbnail for ${checkedKind} ${workId}.`);
        }
        return assertStoredPng(record.bytes, 'thumbnail', workId).slice();
      },

      async listAssets(profileId, kind, id) {
        const pid = requireSafeId(profileId, 'profileId');
        const checkedKind = requireWorkKind(kind);
        const workId = requireSafeId(id, 'id');
        const tx = await transaction([WORK_META, WORK_BLOBS], 'readonly');
        const meta = await requestRecord<WorkMetaRecord | undefined>(
          tx.objectStore(WORK_META).get([pid, checkedKind, workId]),
        );
        if (meta === undefined) throw new BridgeError('not-found', `No ${checkedKind} ${workId}.`);
        const keys = await request(tx.objectStore(WORK_BLOBS).getAllKeys(workBlobRange(pid, checkedKind, workId)));
        return assetIdsFromKeys(keys, pid, checkedKind, workId);
      },

      async readAsset(profileId, kind, id, assetId) {
        const pid = requireSafeId(profileId, 'profileId');
        const checkedKind = requireWorkKind(kind);
        const workId = requireSafeId(id, 'id');
        const checkedAsset = requireSafeId(assetId, 'assetId');
        const tx = await transaction([WORK_BLOBS], 'readonly');
        const record = await requestRecord<WorkBlobRecord | undefined>(
          tx.objectStore(WORK_BLOBS).get([pid, checkedKind, workId, `${WORK_ASSET_PREFIX}${checkedAsset}`]),
        );
        if (record === undefined) {
          throw new BridgeError('not-found', `No asset ${checkedAsset} for ${checkedKind} ${workId}.`);
        }
        return assertStoredWorkAsset(record.bytes, checkedAsset).slice();
      },

      async copy(profileId, kind, id, destinationId = newId()) {
        const pid = requireSafeId(profileId, 'profileId');
        const checkedKind = requireWorkKind(kind);
        const workId = requireSafeId(id, 'id');
        const copyId = requireCopyId(workId, destinationId);
        const copyMeta = await runWriteTx([WORK_META, WORK_BLOBS], async (tx) => {
          const metaStore = tx.objectStore(WORK_META);
          const blobStore = tx.objectStore(WORK_BLOBS);
          const existing = await requestRecord<WorkMetaRecord | undefined>(metaStore.get([pid, checkedKind, copyId]));
          if (existing?.place === 'saved') return existing;
          if (existing !== undefined) {
            throw new BridgeError('not-found', `Work ${copyId} was deleted.`);
          }
          const source = await requestRecord<WorkMetaRecord | undefined>(metaStore.get([pid, checkedKind, workId]));
          if (source?.place !== 'saved') {
            throw new BridgeError('not-found', `No ${checkedKind} ${workId} saved.`);
          }
          const sourceBlobs = await requestRecord<WorkBlobRecord[]>(
            blobStore.getAll(workBlobRange(pid, checkedKind, workId)),
          );
          const dataBlob = sourceBlobs.find((entry) => entry.file === 'data');
          const thumbBlob = sourceBlobs.find((entry) => entry.file === 'thumbnail');
          if (dataBlob === undefined) {
            throw new BridgeError('not-found', `No ${checkedKind} ${workId} saved.`);
          }
          let dataText: string;
          try {
            dataText = assertStoredWorkData(checkedKind, textDecoder.decode(dataBlob.bytes));
          } catch (error) {
            if (error instanceof BridgeError) throw error;
            throw new BridgeError('io', `The saved ${checkedKind} data is not valid UTF-8.`);
          }
          if (thumbBlob === undefined) {
            throw new BridgeError('io', `No thumbnail for ${checkedKind} ${workId}.`);
          }
          assertStoredPng(thumbBlob.bytes, 'thumbnail', workId);
          const assetIds: string[] = [];
          for (const entry of sourceBlobs) {
            if (entry.file.startsWith(WORK_ASSET_PREFIX)) {
              const assetId = entry.file.slice(WORK_ASSET_PREFIX.length);
              assertStoredWorkAsset(entry.bytes, assetId);
              assetIds.push(assetId);
            }
          }
          const validated = validateWork(checkedKind, dataText, assetIds);
          if (!validated.ok) {
            throw new BridgeError(validated.reason === 'too-large' ? 'too-large' : 'io', validated.detail);
          }
          const blobSizes: Record<string, number> = {};
          for (const entry of sourceBlobs) blobSizes[entry.file] = entry.bytes.length;
          const nextMeta: WorkMetaRecord = {
            profileId: pid,
            kind: checkedKind,
            id: copyId,
            place: 'saved',
            updatedAt: now(),
            size: sumBlobSizes(blobSizes),
            blobSizes,
          };
          try {
            for (const entry of sourceBlobs) {
              blobStore.put({ ...entry, id: copyId, bytes: entry.bytes.slice() } satisfies WorkBlobRecord);
            }
            metaStore.put(nextMeta);
          } catch (error) {
            tx.abort();
            throw error;
          }
          return nextMeta;
        });
        return toWorkSummary(copyMeta);
      },

      async trash(profileId, kind, id, deletionId) {
        if (deletionId !== undefined) requireSafeId(deletionId, 'deletionId');
        const pid = requireSafeId(profileId, 'profileId');
        const checkedKind = requireWorkKind(kind);
        const workId = requireSafeId(id, 'id');
        await runWriteTx([WORK_META], async (tx) => {
          const metaStore = tx.objectStore(WORK_META);
          const record = await requestRecord<WorkMetaRecord | undefined>(metaStore.get([pid, checkedKind, workId]));
          if (record?.place !== 'saved') {
            throw new BridgeError('not-found', `No ${checkedKind} ${workId} saved.`);
          }
          record.place = 'trash';
          if (deletionId !== undefined) record.deletionId = deletionId;
          metaStore.put(record);
        });
      },

      async restore(profileId, kind, id) {
        const pid = requireSafeId(profileId, 'profileId');
        const checkedKind = requireWorkKind(kind);
        const workId = requireSafeId(id, 'id');
        const restored = await runWriteTx([WORK_META], async (tx) => {
          const metaStore = tx.objectStore(WORK_META);
          const record = await requestRecord<WorkMetaRecord | undefined>(metaStore.get([pid, checkedKind, workId]));
          if (record === undefined || !isDeletedWork(record)) {
            throw new BridgeError('not-found', `No deleted ${checkedKind} ${workId}.`);
          }
          const next: WorkMetaRecord = {
            profileId: pid,
            kind: checkedKind,
            id: workId,
            place: 'saved',
            updatedAt: record.updatedAt,
            size: record.size,
            ...(record.blobSizes === undefined ? {} : { blobSizes: record.blobSizes }),
          };
          metaStore.put(next);
          return next;
        });
        return toWorkSummary(restored);
      },

      async purge(profileId, kind, id, deletionId) {
        if (deletionId !== undefined) requireSafeId(deletionId, 'deletionId');
        const pid = requireSafeId(profileId, 'profileId');
        const checkedKind = requireWorkKind(kind);
        const workId = requireSafeId(id, 'id');
        const purged = await runWriteTx([PICTURE_META, WORK_META, WORK_BLOBS], async (tx) => {
          const picMetaStore = tx.objectStore(PICTURE_META);
          const metaStore = tx.objectStore(WORK_META);
          const record = await requestRecord<WorkMetaRecord | undefined>(metaStore.get([pid, checkedKind, workId]));
          if (record?.place !== 'trash') {
            throw new BridgeError('not-found', `No ${checkedKind} ${workId} in the trash.`);
          }
          if (record.deletionId !== deletionId) return false;
          let size = record.size;
          let blobSizes = record.blobSizes;
          if (!isValidStoredSize(size) || blobSizes === undefined) {
            const ownBlobs = await requestRecord<WorkBlobRecord[]>(
              tx.objectStore(WORK_BLOBS).getAll(workBlobRange(pid, checkedKind, workId)),
            );
            blobSizes = {};
            for (const entry of ownBlobs) blobSizes[entry.file] = entry.bytes.length;
            size = sumBlobSizes(blobSizes);
          }
          const deletedSeq = await nextDeletionSeq(picMetaStore, metaStore, pid);
          metaStore.put({
            profileId: pid,
            kind: checkedKind,
            id: workId,
            place: 'deleted',
            updatedAt: record.updatedAt,
            deletedAt: now(),
            deletedSeq,
            size,
            blobSizes,
          } satisfies WorkMetaRecord);
          return true;
        });
        if (purged) await pruneDeletedAll(pid);
      },
    },

    window: {
      getState: async () => windowState(),
      async setFullscreen(on) {
        requireBoolean(on, 'fullscreen');
        if (!kioskLock) await setFullscreen(on);
        return windowState();
      },
      async setKioskLock(on) {
        kioskLock = requireBoolean(on, 'kioskLock');
        await setFullscreen(on);
        return windowState();
      },
      // A browser tab cannot hold a close, so no close request ever arrives.
      onCloseRequest: () => () => undefined,
      // A browser tab has no application menu.
      onMenuCommand: () => () => undefined,
      acknowledgeCloseRequest: async () => undefined,
      quit: async () => page.close(),
    },

    output: {
      async exportPicture(png, fileStem) {
        const bytes = requireInputPng(png, 'picture');
        download(bytes, 'image/png', `${requireExportFileStem(fileStem)}.png`);
        return 'saved';
      },

      // A browser asks about each download, so many pictures go in one ZIP.
      async exportPictures(pictures) {
        const taken = new Set<string>();
        const entries = requireExportedPictures(pictures).map(({ png, fileStem }) => {
          let attempt = 1;
          while (taken.has(numberedFileName(fileStem, attempt, 'png'))) attempt += 1;
          const name = numberedFileName(fileStem, attempt, 'png');
          taken.add(name);
          return { name, bytes: png };
        });
        const time = now();
        download(writeZip(entries, time), 'application/zip', `${datedFileStem('Wild Kids pictures', time)}.zip`);
        return 'saved';
      },

      async printPicture(png) {
        const bytes = requireInputPng(png, 'picture');
        const doc = page.document;
        const url = URL.createObjectURL(new Blob([bytes.slice()], { type: 'image/png' }));
        const sheet = doc.createElement('div');
        sheet.dataset.wkPrint = '';
        const style = doc.createElement('style');
        style.textContent =
          '@media screen{[data-wk-print]{display:none}}' +
          '@media print{body>*:not([data-wk-print]){display:none!important}' +
          '[data-wk-print] img{display:block;max-width:100%;max-height:100vh;margin:auto;object-fit:contain}}';
        const image = doc.createElement('img');
        image.alt = '';
        image.src = url;
        sheet.append(style, image);
        doc.body.append(sheet);
        try {
          try {
            await image.decode();
          } catch (error) {
            throw new BridgeError('io', errorMessage(error, 'Picture could not be decoded.'));
          }
          // window.print blocks until the dialog closes. A browser cannot report cancel.
          page.print();
          return 'printed';
        } finally {
          sheet.remove();
          URL.revokeObjectURL(url);
        }
      },
    },

    backup: {
      async save(bytes, fileStem) {
        download(requireBackupBytes(bytes), 'application/zip', `${requireExportFileStem(fileStem)}.zip`);
        return 'saved';
      },

      open() {
        // Detached, so the app's guard against file choosers never sees it.
        const input = page.document.createElement('input');
        input.type = 'file';
        input.accept = '.zip,application/zip';
        return new Promise<Uint8Array | null>((resolve, reject) => {
          input.addEventListener('cancel', () => resolve(null));
          input.addEventListener('change', () => {
            const file = input.files?.[0];
            if (file === undefined) {
              resolve(null);
            } else if (file.size > MAX_BACKUP_BYTES) {
              reject(new BridgeError('too-large', `A backup is at most ${MAX_BACKUP_BYTES} bytes.`));
            } else {
              file.arrayBuffer().then(
                (buffer) => resolve(new Uint8Array(buffer)),
                (error: unknown) => reject(new BridgeError('io', errorMessage(error, 'The file could not be read.'))),
              );
            }
          });
          input.click();
        });
      },
    },
    support: {
      details: async () => log.details(),
      async copyDetails() {
        const text = log.details();
        // The iPhone and iPad app removes navigator.clipboard, so there the copy event is the
        // way, and it must still run straight from the tap: no await comes before it.
        const clipboard: Clipboard | undefined = page.navigator.clipboard;
        if (clipboard === undefined) return copyByEvent(page, text);
        try {
          await clipboard.writeText(text);
          return 'copied';
        } catch {
          return copyByEvent(page, text);
        }
      },
    },
    ...options.native,
  };
  return recordFailures(bridge, log);
}
