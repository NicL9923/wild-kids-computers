import {
  BridgeError,
  comparePictureSummaries,
  type OsFamily,
  type PictureFile,
  type PictureSummary,
  type PlatformBridge,
  type WindowState,
} from '../core/platform/bridge.ts';
import { isPicturePlace, profileDocumentPrefix, setAsideFileName, type PicturePlace } from '../core/platform/names.ts';
import {
  assertStoredDocumentText,
  assertStoredPng,
  requireBoolean,
  requireCopyId,
  requireDocumentName,
  requireDocumentText,
  requireExportFileStem,
  requireInputPng,
  requirePictureFile,
  requirePicturePlace,
  requireSafeId,
  requireSavePictureInput,
} from '../core/platform/validation.ts';
import { testInfoSchema, type TestInfo } from '../core/platform/testInfo.ts';
import { deviceTraits } from './deviceTraits.ts';

const DATABASE_NAME = 'wild-kids-computers';
const DATABASE_VERSION = 2;
const DOCUMENTS = 'documents';
/** Legacy v1 store that combined metadata and full PNG bytes. Deleted during upgrade to v2. */
const LEGACY_PICTURES = 'pictures';
const PICTURE_META = 'pictureMeta';
const PICTURE_BLOBS = 'pictureBlobs';
const BY_PROFILE = 'byProfile';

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
}

interface PictureBlobRecord {
  profileId: string;
  id: string;
  file: PictureFile;
  bytes: Uint8Array;
}

export interface BrowserBridgeOptions {
  indexedDB: IDBFactory;
  /** The page the bridge runs in, for fullscreen, downloads, and printing. */
  window: Window;
  appVersion: string;
  now?: () => number;
  newId?: () => string;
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

function toSummary(record: PictureMetaRecord): PictureSummary {
  const summary: PictureSummary = { id: record.id, updatedAt: record.updatedAt };
  if (record.deletionId !== undefined) summary.deletionId = record.deletionId;
  return summary;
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
 * The browser build's counterpart of WKC_TEST_INFO: `?wkc-test&wkc-seed=7` pins the round seed,
 * so an end-to-end test sees the same question every run.
 */
function queryTestInfo(search: string): { test?: TestInfo } {
  const query = new URLSearchParams(search);
  if (!query.has('wkc-test') || !query.has('wkc-seed')) return {};
  const parsed = testInfoSchema.safeParse({ seed: Number(query.get('wkc-seed')) });
  return parsed.success ? { test: parsed.data } : {};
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

  return {
    info: async () => ({
      ...deviceTraits(page, 'browser'),
      os: osFamilyFromPlatform(page.navigator.platform),
      appVersion: options.appVersion,
      isElectron: false,
      ...queryTestInfo(page.location.search),
    }),

    documents: {
      async read(name) {
        const key = requireDocumentName(name);
        const tx = await transaction([DOCUMENTS], 'readonly');
        const record = await request<DocumentRecord | undefined>(tx.objectStore(DOCUMENTS).get(key));
        if (record === undefined) return null;
        return assertStoredDocumentText(key, record.text);
      },

      async write(name, text) {
        const key = requireDocumentName(name);
        const checked = requireDocumentText(key, text);
        const tx = await transaction([DOCUMENTS], 'readwrite');
        tx.objectStore(DOCUMENTS).put({ text: checked } satisfies DocumentRecord, key);
        await done(tx);
      },

      async setAside(name) {
        const key = requireDocumentName(name);
        const tx = await transaction([DOCUMENTS], 'readwrite');
        const store = tx.objectStore(DOCUMENTS);
        const record = await request<DocumentRecord | undefined>(store.get(key));
        if (record === undefined) return false;
        const stamp = now();
        let attempt = 0;
        while ((await request(store.count(setAsideFileName(key, stamp, attempt)))) > 0) attempt += 1;
        store.put(record, setAsideFileName(key, stamp, attempt));
        store.delete(key);
        await done(tx);
        return true;
      },

      async removeProfile(profileId) {
        const id = requireSafeId(profileId, 'profileId');
        const prefix = profileDocumentPrefix(id);
        const tx = await transaction([DOCUMENTS, PICTURE_META, PICTURE_BLOBS], 'readwrite');
        tx.objectStore(DOCUMENTS).delete(IDBKeyRange.bound(prefix, `${prefix}\uFFFF`));
        const meta = tx.objectStore(PICTURE_META);
        const metaKeys = await request(meta.index(BY_PROFILE).getAllKeys(id));
        for (const key of metaKeys) meta.delete(key);
        const blobs = tx.objectStore(PICTURE_BLOBS);
        const blobKeys = await request(blobs.index(BY_PROFILE).getAllKeys(id));
        for (const key of blobKeys) blobs.delete(key);
        await done(tx);
      },
    },

    pictures: {
      async save(profileId, input) {
        const pid = requireSafeId(profileId, 'profileId');
        const checked = requireSavePictureInput(input);
        const pictureId = requireSafeId(checked.id ?? newId(), 'id');
        // Check and write in one readwrite transaction so a concurrent trash cannot race with save.
        const tx = await transaction([PICTURE_META, PICTURE_BLOBS], 'readwrite');
        const metaStore = tx.objectStore(PICTURE_META);
        if (checked.id !== undefined) {
          const existing = await request<PictureMetaRecord | undefined>(metaStore.get([pid, pictureId]));
          if (existing?.place === 'trash') {
            tx.abort();
            throw new BridgeError('not-found', `Picture ${pictureId} is in the trash.`);
          }
        }
        const meta: PictureMetaRecord = { profileId: pid, id: pictureId, place: 'gallery', updatedAt: now() };
        metaStore.put(meta);
        const blobStore = tx.objectStore(PICTURE_BLOBS);
        blobStore.put({
          profileId: pid,
          id: pictureId,
          file: 'picture',
          bytes: checked.png.slice(),
        } satisfies PictureBlobRecord);
        blobStore.put({
          profileId: pid,
          id: pictureId,
          file: 'thumbnail',
          bytes: checked.thumbnail.slice(),
        } satisfies PictureBlobRecord);
        await done(tx);
        return toSummary(meta);
      },

      async list(profileId, place) {
        const id = requireSafeId(profileId, 'profileId');
        const where = requirePicturePlace(place);
        const tx = await transaction([PICTURE_META], 'readonly');
        const records = await request<PictureMetaRecord[]>(tx.objectStore(PICTURE_META).index(BY_PROFILE).getAll(id));
        return records
          .filter((record) => record.place === where)
          .map(toSummary)
          .toSorted(comparePictureSummaries);
      },

      async read(profileId, id, file: PictureFile) {
        const kind = requirePictureFile(file);
        const pid = requireSafeId(profileId, 'profileId');
        const picId = requireSafeId(id, 'id');
        const tx = await transaction([PICTURE_BLOBS], 'readonly');
        const record = await request<PictureBlobRecord | undefined>(
          tx.objectStore(PICTURE_BLOBS).get([pid, picId, kind]),
        );
        if (record === undefined) throw new BridgeError('not-found', `No ${kind} for picture ${picId}.`);
        return assertStoredPng(record.bytes, kind, picId).slice();
      },

      async copy(profileId, id, destinationId = newId()) {
        const pid = requireSafeId(profileId, 'profileId');
        const picId = requireSafeId(id, 'id');
        const copyId = requireCopyId(picId, destinationId);
        // Check and create in the same transaction, even for concurrent retries from other tabs.
        const tx = await transaction([PICTURE_META, PICTURE_BLOBS], 'readwrite');
        const metaStore = tx.objectStore(PICTURE_META);
        const blobStore = tx.objectStore(PICTURE_BLOBS);
        const existing = await request<PictureMetaRecord | undefined>(metaStore.get([pid, copyId]));
        if (existing?.place === 'gallery') return toSummary(existing);
        if (existing !== undefined) {
          tx.abort();
          throw new BridgeError('not-found', `Picture ${copyId} is in the trash.`);
        }
        const source = await request<PictureMetaRecord | undefined>(metaStore.get([pid, picId]));
        if (source?.place !== 'gallery') {
          tx.abort();
          throw new BridgeError('not-found', `No picture ${picId} in the gallery.`);
        }
        const [pngRecord, thumbRecord] = await Promise.all([
          request<PictureBlobRecord | undefined>(blobStore.get([pid, picId, 'picture'])),
          request<PictureBlobRecord | undefined>(blobStore.get([pid, picId, 'thumbnail'])),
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
        const record = await request<PictureMetaRecord | undefined>(metaStore.get([pid, picId]));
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
        const record = await request<PictureMetaRecord | undefined>(metaStore.get([pid, picId]));
        if (record?.place !== 'trash') {
          tx.abort();
          throw new BridgeError('not-found', `No picture ${picId} in the trash.`);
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
        const tx = await transaction([PICTURE_META, PICTURE_BLOBS], 'readwrite');
        const metaStore = tx.objectStore(PICTURE_META);
        const record = await request<PictureMetaRecord | undefined>(metaStore.get([pid, picId]));
        if (record?.place !== 'trash') {
          tx.abort();
          throw new BridgeError('not-found', `No picture ${picId} in the trash.`);
        }
        // Another tab can restore and delete the same picture before this offer expires.
        // Compare inside the write transaction. An untagged offer matches only untagged trash.
        if (record.deletionId !== deletionId) return;
        metaStore.delete([pid, picId]);
        const blobStore = tx.objectStore(PICTURE_BLOBS);
        blobStore.delete([pid, picId, 'picture']);
        blobStore.delete([pid, picId, 'thumbnail']);
        await done(tx);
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
        const stem = requireExportFileStem(fileStem);
        const url = URL.createObjectURL(new Blob([bytes.slice()], { type: 'image/png' }));
        const link = page.document.createElement('a');
        link.href = url;
        link.download = `${stem}.png`;
        page.document.body.append(link);
        link.click();
        link.remove();
        // The download has started by the time the click returns. A browser cannot report cancel.
        page.setTimeout(() => URL.revokeObjectURL(url), 60_000);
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
  };
}
