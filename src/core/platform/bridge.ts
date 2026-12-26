import type { DeviceTraits } from './device.ts';
import type { TestInfo } from './testInfo.ts';
import type { DocumentName, PicturePlace, WorkKind, WorkPlace } from './names.ts';

/**
 * The one way the renderer reaches the system. The Electron build implements it over IPC and
 * the browser build over browser storage. e2e/bridge/ runs one contract suite against both.
 *
 * The bridge moves bytes and text. It validates names, sizes, and file signatures, and nothing
 * more. Document schemas live in src/core/storage/, so both implementations share them.
 */
export interface PlatformBridge {
  info(): Promise<PlatformInfo>;
  documents: DocumentStore;
  pictures: PictureStore;
  works: WorkStore;
  window: WindowControl;
  output: PictureOutput;
  backup: BackupFiles;
  support: SupportDetails;
}

/** The local support log, for an adult to copy. It holds no names and no pictures. */
interface SupportDetails {
  details(): Promise<string>;
  /**
   * Puts `details()` on the system clipboard, straight from the adult's tap. It takes no text, so
   * the page has no way to write anything else there.
   */
  copyDetails(): Promise<CopyResult>;
}

export type CopyResult = 'copied' | 'failed';

export type OsFamily = 'mac' | 'windows' | 'linux';

interface PlatformInfo extends DeviceTraits {
  /** The operating system family, so shortcut lessons show the right modifier key. */
  os: OsFamily;
  appVersion: string;
  isElectron: boolean;
  /** Present only when the Electron app runs with WKC_TEST=1. */
  test?: TestInfo;
}

export interface DocumentStore {
  /**
   * The document's text, or null when there is none. `upTo` is the newest version the caller
   * reads: a file set aside as newer that is no newer than this goes back in place first.
   */
  read(name: DocumentName, upTo?: number): Promise<string | null>;
  /**
   * Replaces the document atomically, and keeps a copy of it as the last good one. Rejects with
   * `too-large` past MAX_DOCUMENT_BYTES.
   */
  write(name: DocumentName, text: string): Promise<void>;
  /** The copy the last write kept, or null when there is none. */
  readBackup(name: DocumentName): Promise<string | null>;
  /**
   * Moves the document out of the way under a `.corrupt-<timestamp>` name, or a
   * `.newer-v<version>-<timestamp>` name when `newerVersion` says a newer app wrote it, so the next
   * read returns null. Returns false when there was no document to move. The last good copy stays.
   */
  setAside(name: DocumentName, newerVersion?: number): Promise<boolean>;
  /** The ids of the activities that have a saved document, or a last good copy of one, for a profile. */
  activities(profileId: string): Promise<string[]>;
  /** Deletes every document and picture of a profile. Missing data is not an error. */
  removeProfile(profileId: string): Promise<void>;
}

export interface PictureSummary {
  id: string;
  /** Only browser trash needs to distinguish concurrent Undo offers in different tabs. */
  deletionId?: string;
  /** Milliseconds since the epoch of the last save. */
  updatedAt: number;
  /** When it left the trash or was replaced. Only recently deleted pictures have it. */
  deletedAt?: number;
}

/**
 * Canonical listing order: newest first, breaking ties by id ascending. Recently deleted pictures
 * go by when they were deleted, the others by when they were saved.
 */
export function comparePictureSummaries(a: PictureSummary, b: PictureSummary): number {
  return (b.deletedAt ?? b.updatedAt) - (a.deletedAt ?? a.updatedAt) || a.id.localeCompare(b.id);
}

export interface SavePictureInput {
  /**
   * Saves under this id: overwrites the gallery picture with it, or creates it. A retry of a save
   * whose answer never came is then the same save. Refused with `not-found` while a picture with
   * this id is in the trash or recently deleted. Omit it to create a new picture under an id the
   * bridge picks. When keepsReplacedVersion says so, the overwritten version moves to recently
   * deleted under a new id.
   */
  id?: string;
  png: Uint8Array;
  thumbnail: Uint8Array;
  /** The date to keep, when restoring a picture. Omit it to date the picture now. */
  updatedAt?: number;
}

export const PICTURE_FILES = ['picture', 'thumbnail'] as const;
export type PictureFile = (typeof PICTURE_FILES)[number];

export function isPictureFile(value: unknown): value is PictureFile {
  return value === 'picture' || value === 'thumbnail';
}

export interface PictureStore {
  save(profileId: string, input: SavePictureInput): Promise<PictureSummary>;
  /** The pictures in one place, newest first. An unknown profile has none. */
  list(profileId: string, place: PicturePlace): Promise<PictureSummary[]>;
  /** The ids of the profiles that have pictures stored, listed in the profile list or not. */
  profiles(): Promise<string[]>;
  /** Reads a picture from any place. */
  read(profileId: string, id: string, file: PictureFile): Promise<Uint8Array>;
  /**
   * Copies a gallery picture. Pick a fresh destination per intent and reuse it on retries.
   * An existing destination returns its current summary without overwriting any edits.
   * A trashed or deleted destination stays so and fails with not-found. Omit to allocate a new id.
   */
  copy(profileId: string, id: string, destinationId?: string): Promise<PictureSummary>;
  /** Moves a gallery picture to the trash. Restore undoes it. */
  trash(profileId: string, id: string, deletionId?: string): Promise<void>;
  /** Moves a trashed or recently deleted picture back to the gallery, with its date. */
  restore(profileId: string, id: string): Promise<PictureSummary>;
  /**
   * Moves a trashed picture to recently deleted, where it stays for 30 days, size permitting. No
   * call here destroys a picture. A browser Undo timer may purge only the deletion it offered,
   * including legacy untagged trash.
   */
  purge(profileId: string, id: string, deletionId?: string): Promise<void>;
}

export interface WorkSummary {
  id: string;
  kind: WorkKind;
  /** Only browser trash needs to distinguish concurrent Undo offers in different tabs. */
  deletionId?: string;
  /** Milliseconds since the epoch of the last save. */
  updatedAt: number;
  /** When it left the trash. Only recently deleted works have it. */
  deletedAt?: number;
}

/** Canonical listing order for saved works: newest first, breaking ties by id ascending. */
export function compareWorkSummaries(a: WorkSummary, b: WorkSummary): number {
  return (b.deletedAt ?? b.updatedAt) - (a.deletedAt ?? a.updatedAt) || a.id.localeCompare(b.id);
}

export interface WorkListResult {
  readonly items: WorkSummary[];
  /** Number of saved work folders or records of this kind that could not be read. */
  readonly unreadable: number;
}

export interface SaveWorkInput {
  /**
   * Saves under this id: creates or overwrites the saved work. Refused with `not-found` while a
   * work with this id is in the trash or recently deleted. Omit to allocate a new id.
   */
  id?: string;
  /** UTF-8 JSON manifest validated by src/core/storage/works.ts. */
  data: string;
  /** PNG thumbnail shown in galleries, the library, and the parent corner. */
  thumbnail: Uint8Array;
  /**
   * PNG assets to create or overwrite. Keys must pass isSafeId and be referenced by `data`.
   * Stored assets not referenced by `data` are dropped atomically when the save commits.
   */
  putAssets?: Readonly<Record<string, Uint8Array>>;
  /** The date to keep when restoring. Omit to date the work now. */
  updatedAt?: number;
}

/**
 * Multi-file saved works (movies today, extensible to books and sticker scenes). Each work holds
 * a JSON manifest, a thumbnail PNG, and optional PNG assets. Deleted works share the per-profile
 * recently deleted window and 100 MiB cap with pictures in retention.ts.
 */
export interface WorkStore {
  save(profileId: string, kind: WorkKind, input: SaveWorkInput): Promise<WorkSummary>;
  /** Works in one place for one kind, newest first, plus how many could not be read. */
  list(profileId: string, kind: WorkKind, place: WorkPlace): Promise<WorkListResult>;
  /** Profile ids that have any saved work stored, listed in the profile list or not. */
  profiles(): Promise<string[]>;
  readData(profileId: string, kind: WorkKind, id: string): Promise<string>;
  readThumbnail(profileId: string, kind: WorkKind, id: string): Promise<Uint8Array>;
  listAssets(profileId: string, kind: WorkKind, id: string): Promise<string[]>;
  readAsset(profileId: string, kind: WorkKind, id: string, assetId: string): Promise<Uint8Array>;
  /** Copies a saved work and all of its assets. Idempotent when `destinationId` already exists. */
  copy(profileId: string, kind: WorkKind, id: string, destinationId?: string): Promise<WorkSummary>;
  /** Moves a saved work to the trash. Restore undoes it. */
  trash(profileId: string, kind: WorkKind, id: string, deletionId?: string): Promise<void>;
  /** Moves a trashed or recently deleted work back to saved, with its date. */
  restore(profileId: string, kind: WorkKind, id: string): Promise<WorkSummary>;
  /** Moves a trashed work to recently deleted under retention.ts. */
  purge(profileId: string, kind: WorkKind, id: string, deletionId?: string): Promise<void>;
}

/** A command from the application menu that the page runs itself. */
export type MenuCommand = 'undo' | 'redo';

export function isMenuCommand(value: unknown): value is MenuCommand {
  return value === 'undo' || value === 'redo';
}

/** What the main process says when someone tries to close the window. */
export interface CloseRequest {
  /** With kiosk lock on, the parent gate decides. With it off, the app saves and quits. */
  kioskLock: boolean;
}

/**
 * Reads a close request from the main process. Anything malformed counts as kiosk lock, so a
 * bad message can only ever ask for the parent gate, never skip it.
 */
export function toCloseRequest(value: unknown): CloseRequest {
  const kioskLock: unknown = typeof value === 'object' && value !== null ? Reflect.get(value, 'kioskLock') : true;
  return { kioskLock: kioskLock !== false };
}

export interface WindowState {
  fullscreen: boolean;
  kioskLock: boolean;
}

interface WindowControl {
  getState(): Promise<WindowState>;
  setFullscreen(on: boolean): Promise<WindowState>;
  /** Fullscreen, plus a close request goes to the renderer instead of closing. Best effort. */
  setKioskLock(on: boolean): Promise<WindowState>;
  /**
   * Called on every attempt to close the window. The renderer calls acknowledgeCloseRequest() at
   * once, then saves unsaved work and calls quit(); with kiosk lock on, only after the parent gate
   * passes. Without that answer the app closes after a few seconds, because a hung app must still
   * close. Returns an unsubscribe function.
   */
  onCloseRequest(listener: (request: CloseRequest) => void): () => void;
  /**
   * Called when the adult or child chooses Undo or Redo from the macOS Edit menu, so the page's
   * own models handle it instead of the browser. Returns an unsubscribe function.
   */
  onMenuCommand(listener: (command: MenuCommand) => void): () => void;
  acknowledgeCloseRequest(): Promise<void>;
  /** Quits the app. The renderer calls it after saving, and under kiosk lock after the parent gate. */
  quit(): Promise<void>;
}

export type ExportResult = 'saved' | 'cancelled';
export type PrintResult = 'printed' | 'cancelled';

export interface ExportedPicture {
  readonly png: Uint8Array;
  readonly fileStem: string;
}

interface PictureOutput {
  /** Saves a PNG where the adult chooses. `fileStem` must pass isExportFileStem. */
  exportPicture(png: Uint8Array, fileStem: string): Promise<ExportResult>;
  /**
   * Saves many pictures with one question, never one per picture. The desktop app asks for a
   * folder and writes a file for each, adding a number to a taken name instead of replacing it.
   * A browser downloads one ZIP.
   */
  exportPictures(pictures: readonly ExportedPicture[]): Promise<ExportResult>;
  printPicture(png: Uint8Array): Promise<PrintResult>;
}

/** The one file that holds a whole family's backup. src/core/storage/backup.ts makes and reads it. */
interface BackupFiles {
  /** Saves a backup where the adult chooses. `fileStem` must pass isExportFileStem. */
  save(bytes: Uint8Array, fileStem: string): Promise<ExportResult>;
  /**
   * The bytes of a file the adult chooses, or null when they cancel. Rejects with `too-large` past
   * MAX_BACKUP_BYTES. A browser opens its chooser only straight from a click, so call it there
   * before awaiting anything else.
   */
  open(): Promise<Uint8Array | null>;
}

export type BridgeErrorCode =
  /** A name, id, size, or file signature failed validation. */
  | 'invalid-argument'
  /** The text or bytes are over the cap in limits.ts. */
  | 'too-large'
  /** The document or picture does not exist in the place the call needs. */
  | 'not-found'
  /** The call came from a frame that is not the app's own page. */
  | 'forbidden'
  /** The platform ran out of disk space or storage quota. */
  | 'storage-full'
  /** The platform failed to read or write. */
  | 'io';

export class BridgeError extends Error {
  override readonly name = 'BridgeError';
  readonly code: BridgeErrorCode;

  constructor(code: BridgeErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

export function isBridgeError(error: unknown, code?: BridgeErrorCode): error is BridgeError {
  return error instanceof BridgeError && (code === undefined || error.code === code);
}
