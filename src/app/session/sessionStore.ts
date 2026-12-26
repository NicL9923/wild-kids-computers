import type { AudioEngine, VolumeSettings } from '../../audio/audioEngine.ts';
import type { ActivityDefinition } from '../../core/activityKit/defineActivity.ts';
import { withDeadline } from '../../core/activityKit/deadline.ts';
import { type Cancel, systemScheduler, type Scheduler } from '../../core/activityKit/scheduler.ts';
import { ensureVisibleForBand } from '../../core/activityKit/visibility.ts';
import { DEFAULT_BAND, type Band } from '../../core/bands.ts';
import {
  BridgeError,
  isBridgeError,
  type BridgeErrorCode,
  type DocumentStore,
  type PictureFile,
  type PictureStore,
  type PictureSummary,
  type PlatformBridge,
  type SavePictureInput,
  type SaveWorkInput,
  type WorkListResult,
  type WorkStore,
  type WorkSummary,
} from '../../core/platform/bridge.ts';
import {
  documentNames,
  isSafeId,
  profileDocumentPrefix,
  type DocumentName,
  type PicturePlace,
  type WorkKind,
  type WorkPlace,
} from '../../core/platform/names.ts';
import type { TestInfo } from '../../core/platform/testInfo.ts';
import { findOrphanedFolders, type OrphanedFolder } from '../../core/storage/adoption.ts';
import { createBackup, restoreBackup, type Backup, type RestoreResult } from '../../core/storage/backup.ts';
import { loadDocument, saveDocument, type DocumentSpec, type LoadResult } from '../../core/storage/document.ts';
import { newProfileId } from '../../core/storage/ids.ts';
import { localDateKey, recordPracticeDay, recordRound, recordStep } from '../../core/storage/progress.ts';
import {
  appDocument,
  profilesDocument,
  profileSchema,
  playDocument,
  progressDocument,
  progressDocumentForBand,
  settingsDocument,
  type ActivityProgress,
  type ActivityStateDocument,
  type AppDocument,
  type Profile,
  type ProfilesDocument,
  type ProgressDocument,
  type PlayDocument,
  type Settings,
  type RoundOutcome,
} from '../../core/storage/schemas.ts';
import type { ThemeSettings } from '../theme/theme.ts';
import { createSerialQueues } from './serialQueues.ts';
import { createPlayMeter, isSessionLimitReached, type PlayMeter, type SessionClock } from './sessionLength.ts';

/**
 * The session: the saved documents of the app and of the active profile, held in memory and
 * written back through the bridge. Screens read it through the hooks in sessionHooks.ts.
 *
 * Every write to one document runs after the earlier ones, and a burst of updates coalesces into
 * the fewest writes that still end with the newest value. A read that started before an update
 * never replaces the updated value. A failed write becomes `saveProblem`, never a rejection.
 *
 * Deadlines bound startup and reads. A slow save reports a problem, but the queue waits for
 * the actual outcome before running the next write. Profile creation and removal, gallery
 * copies, deletes and restores always return their real outcome, however late.
 */

export type SessionStatus =
  /** The app or profiles document, or the active profile's settings or progress, is loading. */
  | 'loading'
  /**
   * The app or profiles document could not be read, so the app cannot know which children it has.
   * Nothing is replaced with defaults and nothing is written until `retryStart()` reads them.
   */
  | 'unavailable'
  /** First launch is not done, or no profile exists. */
  | 'needs-first-launch'
  /**
   * Profiles exist and none is active, including when the chosen profile's settings or progress
   * could not be read: `profileNotOpened` names it then.
   */
  | 'needs-profile'
  /** A profile is active and its settings and progress are loaded. */
  | 'ready';

/** What a screen can show after a write or a picture change failed. */
export interface SaveProblem {
  /** The document name, or `pictures/<profile-id>` for a picture change. */
  readonly target: string;
  readonly operation: 'write' | 'remove-profile' | 'kiosk-lock' | PictureWrite | WorkWrite;
  readonly code: BridgeErrorCode;
  readonly message: string;
}

/**
 * A saved document that could not be used, so the parent corner can say so. `restored` came back
 * from its last good copy, `reset` went back to the defaults.
 */
export interface LoadProblem {
  readonly document: DocumentName;
  readonly status: 'restored' | 'reset';
  readonly problem: string;
}

export interface ActivityStateEntry<S = unknown> {
  readonly loaded: boolean;
  /**
   * The saved state could not be read. Nothing is written and updates are dropped until
   * `openActivityState` reads it again.
   */
  readonly unreadable: boolean;
  /** The activity's own state, unwrapped from its versioned document. */
  readonly state: S;
  /** The spec the state was opened with. Only that spec can read it. */
  readonly spec: DocumentSpec<ActivityStateDocument<S>>;
}

/** Whether an entry was opened with this spec, so its state has the spec's type. */
export function isEntryOf<S>(
  entry: ActivityStateEntry,
  spec: DocumentSpec<ActivityStateDocument<S>>,
): entry is ActivityStateEntry<S> {
  return entry.spec === spec;
}

/**
 * The child the parent corner is looking at, who need not be the one playing. Looking never
 * changes who is playing, or what the next launch opens.
 */
export interface ChildInView {
  readonly profileId: string;
  readonly settings: Settings;
  readonly progress: ProgressDocument;
  readonly activityStates: Readonly<Record<string, ActivityStateEntry>>;
  /** Settings and progress are read, so they can be shown and changed. */
  readonly loaded: boolean;
  /** Settings or progress could not be read. Nothing is written; `viewProfile` reads them again. */
  readonly unreadable: boolean;
}

/** A backup, with whether some change on screen is not on disk and so may not be in it. */
type FamilyBackup = Backup & { readonly unsavedChanges: boolean };

export interface SessionSnapshot {
  readonly status: SessionStatus;
  readonly app: AppDocument;
  readonly profiles: readonly Profile[];
  readonly activeProfile: Profile | null;
  /**
   * The profile last chosen whose settings or progress could not be read, so it is not active.
   * Choosing it again reads them again. Null once any profile opens or it is removed.
   */
  readonly profileNotOpened: string | null;
  /** The active profile's settings, or the defaults when no profile is active. */
  readonly settings: Settings;
  /** The active profile's progress, or empty progress when no profile is active. */
  readonly progress: ProgressDocument;
  /** The band, text size, letter spacing, and motion setting the app root applies. */
  readonly theme: ThemeSettings;
  /** Activity state documents of the active profile, by activity id. */
  readonly activityStates: Readonly<Record<string, ActivityStateEntry>>;
  /** The child `viewProfile` named, or null. */
  readonly inView: ChildInView | null;
  /** Present only when the app runs under an end-to-end test. */
  readonly testInfo: TestInfo | null;
  /** The newest failed write. A later successful write of the same target clears it. */
  readonly saveProblem: SaveProblem | null;
  readonly loadProblems: readonly LoadProblem[];
}

/** A partial change to merge, or a function from the current value to the next. */
export type Update<T> = Partial<T> | ((current: T) => T);

export type NewProfile = Omit<Profile, 'id'>;

export type BridgeResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: BridgeError };

type PictureWrite = 'save-picture' | 'copy-picture' | 'trash-picture' | 'restore-picture' | 'purge-picture';
type WorkWrite = 'save-work' | 'copy-work' | 'trash-work' | 'restore-work' | 'purge-work';

/**
 * A profile's multi-file saved works (movies today, extensible to books and sticker scenes).
 * Calls never reject and run in order per profile.
 */
export interface ProfileWorks {
  readonly profileId: string;
  readonly list: (kind: WorkKind, place: WorkPlace) => Promise<BridgeResult<WorkListResult>>;
  readonly readData: (kind: WorkKind, id: string) => Promise<BridgeResult<string>>;
  readonly readThumbnail: (kind: WorkKind, id: string) => Promise<BridgeResult<Uint8Array>>;
  readonly listAssets: (kind: WorkKind, id: string) => Promise<BridgeResult<string[]>>;
  readonly readAsset: (kind: WorkKind, id: string, assetId: string) => Promise<BridgeResult<Uint8Array>>;
  readonly save: (kind: WorkKind, input: SaveWorkInput) => Promise<BridgeResult<WorkSummary>>;
  readonly copy: (kind: WorkKind, id: string, destinationId?: string) => Promise<BridgeResult<WorkSummary>>;
  readonly trash: (kind: WorkKind, id: string, deletionId?: string) => Promise<BridgeResult<void>>;
  readonly restore: (kind: WorkKind, id: string) => Promise<BridgeResult<WorkSummary>>;
  readonly purge: (kind: WorkKind, id: string, deletionId?: string) => Promise<BridgeResult<void>>;
}

/**
 * The active profile's pictures. Calls never reject. Copy, trash and restore report the real
 * outcome even after the UI indicates a slow operation. Reuse the same destination on a retry.
 */
export interface ProfilePictures {
  readonly profileId: string;
  readonly list: (place: PicturePlace) => Promise<BridgeResult<PictureSummary[]>>;
  readonly read: (id: string, file: PictureFile) => Promise<BridgeResult<Uint8Array>>;
  readonly save: (input: SavePictureInput) => Promise<BridgeResult<PictureSummary>>;
  readonly copy: (id: string, destinationId?: string) => Promise<BridgeResult<PictureSummary>>;
  readonly trash: (id: string, deletionId?: string) => Promise<BridgeResult<void>>;
  readonly restore: (id: string) => Promise<BridgeResult<PictureSummary>>;
  readonly purge: (id: string, deletionId?: string) => Promise<BridgeResult<void>>;
}

/** The part of the audio engine the session drives. */
type SessionAudio = Pick<AudioEngine, 'volume' | 'setVolume' | 'onVolumeChange'>;

export interface SessionStoreOptions {
  bridge: PlatformBridge;
  /** Gets the active profile's volume and mute, and saves changes made through it. */
  audio?: SessionAudio;
  clock?: SessionClock;
  /** The timers of the bridge call deadline. Real time by default; a test steps a manual scheduler. */
  timers?: Pick<Scheduler, 'setTimeout'>;
}

/** What one child's activities write. See `SessionStore.writesFor`. */
export interface ProfileWrites {
  /**
   * Records a finished round. `difficulty` is the next level, from the activity kit, and `missed`
   * the questions to bring back, for an activity that reviews.
   */
  readonly recordRound: (
    activityId: string,
    outcome: Omit<RoundOutcome, 'at'>,
    difficulty?: number,
    missed?: readonly string[],
  ) => void;
  /** Records that the child reached a step of a sequence activity. */
  readonly recordStep: (activityId: string, reachedStep: number) => void;
  /** Marks the day practiced without recording a round, level, or furthest step. */
  readonly recordPracticeDay: (activityId: string) => void;
  readonly updateActivityState: <S>(
    activityId: string,
    spec: DocumentSpec<ActivityStateDocument<S>>,
    update: (state: S) => S,
  ) => void;
}

export interface SessionStore {
  readonly subscribe: (listener: () => void) => () => void;
  readonly getSnapshot: () => SessionSnapshot;
  /** Loads the app and profiles documents and the last active profile. Call once. */
  readonly start: () => Promise<void>;
  /**
   * With status `unavailable`, reads the app and profiles documents that could not be read, and
   * goes on as `start` does once both are open. A retry already running is reused.
   */
  readonly retryStart: () => Promise<void>;
  /** Resolves when every write queued so far has settled. Call before quitting. */
  readonly flush: () => Promise<void>;
  /** Whether a read or write is queued or running, so quitting now could drop a write. */
  readonly hasPendingWork: () => boolean;

  readonly updateApp: (update: Update<AppDocument>) => void;
  /** Saves kiosk lock and turns it on or off for the window. */
  readonly setKioskLock: (on: boolean) => Promise<BridgeResult<void>>;

  /**
   * Adds a profile once the profile list that names it is saved, however long that takes, and
   * resolves to it. Until then it is not listed, so nothing can choose it or save its work. On
   * failure it is not added and `saveProblem` says why. It does not become active. Throws at once
   * past MAX_PROFILES, on a bad field, or while the profile list is not open.
   */
  readonly createProfile: (profile: NewProfile) => Promise<BridgeResult<Profile>>;
  /**
   * createProfile under an id that already has pictures on disk, which findOrphanedFolders
   * names. Throws at once when the list already has the id.
   */
  readonly adoptProfile: (profileId: string, profile: NewProfile) => Promise<BridgeResult<Profile>>;
  readonly updateProfile: (profileId: string, update: Update<NewProfile>) => void;
  /**
   * Saves a profile update and waits for writes to finish. When the band changes and an area
   * would be left empty, writes the visibility repair first and stops on error with the old band.
   */
  readonly saveProfile: (
    profileId: string,
    update: Update<NewProfile>,
    definitions?: readonly Pick<ActivityDefinition, 'id' | 'area' | 'order' | 'bands'>[],
  ) => Promise<BridgeResult<Profile>>;
  /**
   * Removes a profile with its documents and pictures, after an adult confirmed it. The removal
   * happens at one write of the profile list without it, and this resolves only when that write
   * really ends, however long it takes. Until then the profile stays as it was. On success it is
   * gone, no longer active, and its files are deleted once, best effort. On failure it stays,
   * exactly as before, and `saveProblem` says why.
   */
  readonly deleteProfile: (profileId: string) => Promise<BridgeResult<void>>;
  /**
   * Makes a profile active and loads its documents, or makes none active with null. When its
   * settings or progress cannot be read, it does not stay active, the status is `needs-profile`,
   * and `profileNotOpened` names it.
   */
  readonly chooseProfile: (profileId: string | null) => void;
  /**
   * Plays at the default volume, for a screen where no child's settings apply, until the returned
   * release is called. A volume change made meanwhile is not saved to anyone.
   */
  readonly holdDefaultVolume: () => () => void;

  /** Throws when no profile is active, because there are no settings to save. */
  readonly updateSettings: (update: Update<Settings>) => void;
  /** Reads one listed child's settings without changing who is playing or in view. */
  readonly readSettingsFor: (profileId: string) => Promise<Settings | null>;
  /** Updates one listed child's settings without changing who is playing or in view. */
  readonly updateSettingsFor: (profileId: string, update: Update<Settings>) => void;

  readonly progressOf: (activityId: string) => ActivityProgress | undefined;
  /**
   * Starts loading an activity's state for the active profile. Repeat calls reuse the first load,
   * except after a read that failed, which they try again.
   */
  readonly openActivityState: <S>(activityId: string, spec: DocumentSpec<ActivityStateDocument<S>>) => void;
  /**
   * What one child's activities write: rounds, steps, and saved state. A screen binds it to the
   * child it is showing, so a write made after the player changed, such as a save still waiting,
   * goes to that child and never to the next one. Once the child is removed, writes do nothing.
   */
  readonly writesFor: (profileId: string) => ProfileWrites;

  /** The pictures of a profile id, or of the active profile. Throws with neither. */
  readonly pictures: (profileId?: string) => ProfilePictures;
  /** The saved works of a profile id, or of the active profile. Throws with neither. */
  readonly works: (profileId?: string) => ProfileWorks;

  // ---- the parent corner --------------------------------------------------

  /**
   * Opens a child's settings and progress to look at them, or closes them with null. The player
   * stays the player. While a child is in view the engine plays at their volume. Calling it again
   * for a child whose documents could not be read reads them again.
   */
  readonly viewProfile: (profileId: string | null) => void;
  /** `updateSettings` for the child in view. Throws when there is none. */
  readonly updateViewedSettings: (update: Update<Settings>) => void;
  /** `openActivityState` for the child in view. Throws when there is none. */
  readonly openViewedActivityState: <S>(activityId: string, spec: DocumentSpec<ActivityStateDocument<S>>) => void;

  /** Waits for queued writes, then packs every listed child. Never rejects. */
  readonly createBackup: (appVersion: string) => Promise<BridgeResult<FamilyBackup>>;
  /**
   * Adds a backup's children next to the ones here; see core/storage/backup.ts. Rejects with a
   * BackupError, before writing anything, for a file it cannot restore.
   */
  readonly restoreBackup: (bytes: Uint8Array) => Promise<RestoreResult>;
  /**
   * Picture folders that belong to no listed child, which `adoptProfile` can give back to one.
   * A child deleted this session is left out.
   */
  readonly findOrphanedFolders: () => Promise<BridgeResult<OrphanedFolder[]>>;

  /** The child did something on a child screen, so the time around it is play. */
  readonly notePlay: () => void;
  /** The child left the child screens. Counts and saves the play up to now. */
  readonly pausePlay: () => void;
  /** Milliseconds of active play by the active profile today. Counted while it has a session length. */
  readonly playedMs: () => number;
  /** Whether the parent's session length is used up. False when no limit is set or no profile is active. */
  readonly isSessionLimitReached: () => boolean;
  /**
   * Adds play time to the active profile's limit, for "a little more time" from the closing
   * screen. It lasts until the profile changes or the app restarts. Does nothing with no profile.
   */
  readonly grantPlayTime: (ms: number) => void;
}

/**
 * How long one bridge call of the session may take, in milliseconds. A document is a small JSON
 * file and a picture a few megabytes, which a slow laptop's disk reads or writes in well under a
 * second. The paint studio's picture calls use the same bound.
 */
export const SESSION_CALL_DEADLINE_MS = 10_000;

/**
 * A bridge call whose answer has a deadline. `answer` settles the way the call does, or rejects
 * at the deadline. `landed` settles when the call really ends, however late.
 */
interface HeldCall<T> {
  readonly answer: Promise<T>;
  readonly landed: Promise<T>;
}

/** The part of the bridge the session uses. */
interface SessionBridge {
  readonly info: PlatformBridge['info'];
  /** A write's answer has a deadline; the document's queue waits for `landed`. */
  readonly documents: Pick<DocumentStore, 'read' | 'readBackup' | 'setAside' | 'removeProfile'> & {
    write(name: DocumentName, text: string): HeldCall<void>;
  };
  readonly pictures: PictureStore;
  readonly works: WorkStore;
  readonly window: Pick<PlatformBridge['window'], 'setKioskLock'>;
}

/**
 * Bounds startup, document operations and window calls. Pictures have their own deadlines in
 * picturesFor, where the wait for earlier writes can be included.
 */
function boundedBridge(bridge: PlatformBridge, timers: Pick<Scheduler, 'setTimeout'>, ms: number): SessionBridge {
  function held<A extends unknown[], T>(what: string, call: (...args: A) => Promise<T>): (...args: A) => HeldCall<T> {
    return (...args) => {
      let work: Promise<T>;
      try {
        work = call(...args);
      } catch (error) {
        work = Promise.reject(error instanceof Error ? error : new Error(String(error)));
      }
      const landed = work.catch((error: unknown) => {
        throw toBridgeError(error);
      });
      // Whoever waits only for the answer must not see `landed` reject unhandled.
      landed.catch(() => undefined);
      const answer = withDeadline(work, ms, timers, `The bridge call ${what}`).catch((error: unknown) => {
        throw toBridgeError(error);
      });
      return { answer, landed };
    };
  }
  function bound<A extends unknown[], T>(what: string, call: (...args: A) => Promise<T>): (...args: A) => Promise<T> {
    const heldCall = held(what, call);
    return (...args) => heldCall(...args).answer;
  }
  const { documents, pictures, works, window } = bridge;
  return {
    info: bound('info', () => bridge.info()),
    documents: {
      read: bound('documents.read', (name, upTo) => documents.read(name, upTo)),
      readBackup: bound('documents.readBackup', (name) => documents.readBackup(name)),
      write: held('documents.write', (name, text) => documents.write(name, text)),
      setAside: bound('documents.setAside', (name, newerVersion) => documents.setAside(name, newerVersion)),
      removeProfile: bound('documents.removeProfile', (profileId) => documents.removeProfile(profileId)),
    },
    pictures,
    works,
    window: { setKioskLock: bound('window.setKioskLock', (on) => window.setKioskLock(on)) },
  };
}

const systemClock: SessionClock = {
  now: () => Date.now(),
  monotonic: () => performance.now(),
};

/** An update waiting for its document to load. A method, so a cell of a narrower type still fits a wider one. */
interface EarlyUpdate<T> {
  apply(current: T): T;
}

/** Lifecycle of one saved document cell: never both loaded and unreadable. */
type CellPhase = 'loading' | 'unreadable' | 'loaded';

/** One saved document held in memory. */
class Cell<T> {
  value: T;
  private phase: CellPhase = 'loading';
  writeQueued = false;
  /** How many changes of the value were asked to be saved, and how many of those are on disk. */
  revision = 0;
  savedRevision = 0;
  /** Writes that failed since the last one that landed, which sets the wait before the next. */
  failures = 0;
  cancelRetry: Cancel | null = null;
  /** Reads and writes of this cell queued or running, including a write past its deadline. */
  tasks = 0;
  /** Updates made before the load finished, oldest first. They apply in one queued task. */
  readonly early: EarlyUpdate<T>[] = [];
  readonly ready: Promise<void>;
  private markReady: () => void = () => {};

  readonly name: DocumentName;
  readonly spec: DocumentSpec<T>;
  /** The app cannot go on without the saved value: defaults would hide or overwrite it. */
  readonly required: boolean;

  constructor(name: DocumentName, spec: DocumentSpec<T>, required = false) {
    this.name = name;
    this.spec = spec;
    this.required = required;
    this.value = spec.defaults();
    this.ready = new Promise((resolve) => {
      this.markReady = resolve;
    });
  }

  get loaded(): boolean {
    return this.phase === 'loaded';
  }

  /** The disk does not have the value yet, so the cell must be kept and written again. */
  get dirty(): boolean {
    return this.savedRevision < this.revision;
  }

  /**
   * True when the last read failed or passed its deadline. The cell then stays unloaded with its
   * value untouched, so nothing writes defaults over the saved file. A required cell is read again
   * in place by `retryStart`; any other cell is never written and a fresh cell reads the file again.
   */
  get unreadable(): boolean {
    return this.phase === 'unreadable';
  }

  /** Commits a successful read. No-op if the cell is already loaded. */
  finishLoad(value: T): boolean {
    if (this.phase === 'loaded') return false;
    this.value = value;
    this.phase = 'loaded';
    this.markReady();
    return true;
  }

  /** Records a failed read. No-op if the cell is already loaded. */
  failLoad(): boolean {
    if (this.phase === 'loaded') return false;
    this.phase = 'unreadable';
    // Ends the load of a cell that is not required without a value, so updates waiting for it drop.
    if (!this.required) this.markReady();
    return true;
  }
}

/** One profile's documents, held for the player or for the child in view. */
interface OpenProfile {
  readonly profileId: string;
  readonly settings: Cell<Settings>;
  readonly progress: Cell<ProgressDocument>;
  readonly activityStates: Map<string, Cell<ActivityStateDocument<unknown>>>;
  /** Today's play and the extra time granted. Kept in memory between the saves. */
  readonly play: Cell<PlayDocument>;
  readonly meter: PlayMeter;
  /** Play counted since the play document was last queued for writing. */
  unsavedPlayMs: number;
}

/** Mutually exclusive profile selection state: active, failed-to-open, or none. */
type ProfileSlot =
  | { readonly kind: 'none' }
  | { readonly kind: 'active'; readonly profile: OpenProfile }
  | { readonly kind: 'unopened'; readonly profileId: string };

/** Explicit startup lifecycle: initial open never races retryStart, and finalization runs once. */
type StartupState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'starting' }
  | { readonly kind: 'unavailable'; readonly retrying: Promise<void> | null }
  | { readonly kind: 'open' };

function isCellOf<T, S extends T>(cell: Cell<T>, spec: DocumentSpec<S>): cell is Cell<S> {
  return cell.spec === spec;
}

/** Every document is read, or the play record failed, which only makes it count from zero. */
function isOpen({ settings, progress, play }: OpenProfile): boolean {
  return settings.loaded && progress.loaded && (play.loaded || play.unreadable);
}

function isUnreadable({ settings, progress }: OpenProfile): boolean {
  return settings.unreadable || progress.unreadable;
}

function activityEntries(profile: OpenProfile | null): Record<string, ActivityStateEntry> {
  const entries: Record<string, ActivityStateEntry> = {};
  for (const [activityId, cell] of profile?.activityStates ?? []) {
    entries[activityId] = {
      loaded: cell.loaded,
      unreadable: cell.unreadable,
      state: cell.value.state,
      spec: cell.spec,
    };
  }
  return entries;
}

function toBridgeError(error: unknown): BridgeError {
  if (isBridgeError(error)) return error;
  return new BridgeError('io', error instanceof Error ? error.message : String(error));
}

function applyUpdate<T>(current: T, update: Update<T>): T {
  if (typeof update === 'function') return update(current);
  return { ...current, ...update };
}

function volumeOf(settings: Settings): VolumeSettings {
  return { voice: settings.voiceVolume, effects: settings.effectsVolume, muted: settings.muted };
}

function sameVolume(a: VolumeSettings, b: VolumeSettings): boolean {
  return a.voice === b.voice && a.effects === b.effects && a.muted === b.muted;
}

const DEFAULT_SETTINGS = settingsDocument.defaults();

/** The wait before a failed write is tried again. It doubles with each failure, up to the last. */
const FIRST_RETRY_MS = 1_000;
const LAST_RETRY_MS = 60_000;

/** How much play is counted before it is written again, so a crash loses little. */
const PLAY_SAVE_MS = 15_000;
const EMPTY_PROGRESS = progressDocument.defaults();

export function createSessionStore(options: SessionStoreOptions): SessionStore {
  const { audio } = options;
  const timers = options.timers ?? systemScheduler();
  const bridge = boundedBridge(options.bridge, timers, SESSION_CALL_DEADLINE_MS);
  const clock = options.clock ?? systemClock;
  const queues = createSerialQueues();
  const listeners = new Set<() => void>();
  // Defaults in place of either would hide the children's profiles, and the next write would
  // replace them, so the app waits for both.
  const app = new Cell(documentNames.app, appDocument, true);
  const profiles = new Cell(documentNames.profiles, profilesDocument, true);
  /** Profiles removed from the list this session. Their pictures take no more changes. */
  const removed = new Set<string>();
  /**
   * Documents with a read or write still queued or running, by name. Choosing a profile again, or
   * opening an activity's state again, takes the cell from here instead of reading the file, which
   * may not have the newest value yet. A cell leaves once its queue is empty.
   */
  const busyCells = new Map<DocumentName, Cell<unknown>>();
  let startup: StartupState = { kind: 'idle' };
  let profileSlot: ProfileSlot = { kind: 'none' };
  /** The child the parent corner looks at. */
  let viewId: string | null = null;
  /** Their documents, while they are not the player. Never set for the active profile. */
  let viewed: OpenProfile | null = null;
  let testInfo: TestInfo | null = null;
  /** What has failed and not yet worked again, by target, newest last. */
  const problems = new Map<string, SaveProblem>();
  /** Cells with a value the disk does not have yet. */
  const unsaved = new Map<DocumentName, Cell<unknown>>();
  let loadProblems: LoadProblem[] = [];
  /** Whether the engine plays at a child's saved volume, and how many screens hold the default one. */
  let childVolume = false;
  let defaultVolumeHolds = 0;
  let snapshot = buildSnapshot();

  function activeProfile(): OpenProfile | null {
    return profileSlot.kind === 'active' ? profileSlot.profile : null;
  }

  function profileInView(): OpenProfile | null {
    const active = activeProfile();
    return viewId !== null && active?.profileId === viewId ? active : viewed;
  }

  function unopenedProfileId(): string | null {
    return profileSlot.kind === 'unopened' ? profileSlot.profileId : null;
  }

  function buildSnapshot(): SessionSnapshot {
    const active = activeProfile();
    const currentProfile =
      active === null ? null : (profiles.value.profiles.find((p) => p.id === active.profileId) ?? null);
    const settings = active?.settings.value ?? DEFAULT_SETTINGS;
    const band: Band = currentProfile?.band ?? DEFAULT_BAND;
    const shown = profileInView();
    return {
      status: statusOf(),
      app: app.value,
      profiles: profiles.value.profiles,
      activeProfile: currentProfile,
      profileNotOpened: unopenedProfileId(),
      settings,
      progress: active?.progress.value ?? EMPTY_PROGRESS,
      theme: {
        band,
        textSize: settings.textSize,
        letterSpacing: settings.letterSpacing,
        reducedMotion: settings.reducedMotion,
        highContrast: settings.highContrast,
        pointerSize: settings.pointerSize,
      },
      activityStates: activityEntries(active),
      inView:
        shown === null
          ? null
          : {
              profileId: shown.profileId,
              settings: shown.settings.value,
              progress: shown.progress.value,
              activityStates: activityEntries(shown),
              loaded: isOpen(shown),
              unreadable: isUnreadable(shown),
            },
      testInfo,
      saveProblem: [...problems.values()].at(-1) ?? null,
      loadProblems,
    };
  }

  function statusOf(): SessionStatus {
    if (startup.kind === 'idle' || startup.kind === 'starting') return 'loading';
    if (startup.kind === 'unavailable') return 'unavailable';
    if (!app.value.firstLaunchDone || profiles.value.profiles.length === 0) return 'needs-first-launch';
    if (profileSlot.kind !== 'active') return 'needs-profile';
    return isOpen(profileSlot.profile) ? 'ready' : 'loading';
  }

  function emit(): void {
    snapshot = buildSnapshot();
    syncAudio();
    for (const listener of listeners) listener();
  }

  // ---- audio ------------------------------------------------------------------------------

  /** Whose settings the engine plays at: the child in view, or else the player. */
  function volumeProfile(): OpenProfile | null {
    return profileInView() ?? activeProfile();
  }

  /**
   * Pushes that profile's volume to the engine once its settings are loaded. When there is none
   * any more, the default volume comes back once, so one child's mute never silences the next
   * screen, and a mute made there stays.
   */
  function syncAudio(): void {
    if (audio === undefined || defaultVolumeHolds > 0) return;
    const profile = volumeProfile();
    if (profile === null) {
      if (childVolume) putVolume(volumeOf(DEFAULT_SETTINGS));
      childVolume = false;
      return;
    }
    if (!profile.settings.loaded) return;
    childVolume = true;
    putVolume(volumeOf(profile.settings.value));
  }

  function putVolume(wanted: VolumeSettings): void {
    if (audio !== undefined && !sameVolume(audio.volume, wanted)) audio.setVolume(wanted);
  }

  function holdDefaultVolume(): () => void {
    defaultVolumeHolds += 1;
    if (defaultVolumeHolds === 1) putVolume(volumeOf(DEFAULT_SETTINGS));
    let held = true;
    return () => {
      if (!held) return;
      held = false;
      defaultVolumeHolds -= 1;
      syncAudio();
    };
  }

  /** Saves a volume or mute change made on the engine, such as the mute control. */
  function onEngineVolume(volume: VolumeSettings): void {
    // A change made while no child's settings apply belongs to nobody.
    if (defaultVolumeHolds > 0) return;
    const profile = volumeProfile();
    if (profile === null || !profile.settings.loaded) return;
    if (sameVolume(volume, volumeOf(profile.settings.value))) return;
    updateSettingsOf(profile, { voiceVolume: volume.voice, effectsVolume: volume.effects, muted: volume.muted });
  }

  // ---- documents --------------------------------------------------------------------------

  /**
   * Reads a document into its cell. The read waits behind writes already queued for the same
   * name, so it sees them. Updates made before it finishes wait for it, so they apply to the
   * saved value instead of the defaults, and the read cannot replace them.
   */
  function load<T>(cell: Cell<T>): void {
    void readInto(cell);
  }

  /**
   * `queued` false reads at once instead of behind the document's queue. Only a retry of a
   * required document does that: while it is unloaded, the only tasks on its queue are updates
   * waiting for this very read, so a queued read would wait for them forever.
   */
  async function readInto<T>(cell: Cell<T>, queued = true): Promise<void> {
    if (cell.loaded) return;
    const read = () => loadDocument(bridge.documents, cell.name, cell.spec);
    let result: LoadResult<T>;
    try {
      result = await (queued ? runFor(cell, read) : read());
    } catch (error) {
      // loadDocument never throws on bad data. This covers a bridge that broke its contract.
      result = { value: cell.spec.defaults(), status: 'unreadable', problem: toBridgeError(error).message };
    }
    // Defaults never stand in for a document that could not be read: the next write would put
    // them over the saved file. Only a read that answered "nothing saved" or "set aside" gives them.
    if (result.status === 'unreadable') {
      if (!cell.failLoad()) return;
      if (!cell.required) {
        if (busyCells.get(cell.name) === cell) busyCells.delete(cell.name);
        leaveUnopened(cell);
      }
      emit();
      return;
    }
    if (!cell.finishLoad(result.value)) return;
    if (result.status === 'reset' || result.status === 'restored') {
      loadProblems = [...loadProblems, { document: cell.name, status: result.status, problem: result.problem ?? '' }];
    }
    if (result.status === 'migrated' || result.status === 'restored') queueWrite(cell);
    emit();
  }

  /**
   * A profile whose settings or progress could not be read does not stay active, so nothing
   * reads, shows, or writes defaults in their place. The other profiles can still be chosen.
   */
  function leaveUnopened(cell: Cell<unknown>): void {
    const active = activeProfile();
    if (active === null || (active.settings !== cell && active.progress !== cell)) return;
    if (viewId === active.profileId) viewed = active;
    profileSlot = { kind: 'unopened', profileId: active.profileId };
  }

  /** Runs a read or write of the cell in its document's queue, and keeps the cell findable meanwhile. */
  function runFor<T, R>(cell: Cell<T>, task: () => Promise<R>): Promise<R> {
    cell.tasks += 1;
    if (!cell.unreadable || cell.required) busyCells.set(cell.name, cell);
    const result = queues.run(cell.name, task);
    void result
      .finally(() => {
        cell.tasks -= 1;
        if (cell.tasks === 0 && busyCells.get(cell.name) === cell) busyCells.delete(cell.name);
      })
      .catch(() => undefined);
    return result;
  }

  /**
   * The cell of a profile document. While an earlier cell of the same document still has work
   * queued and has not failed to read, that cell is the truth, so it is used again; otherwise a
   * new cell reads the file.
   */
  function openCell<T>(name: DocumentName, spec: DocumentSpec<T>): Cell<T> {
    const kept = unsaved.get(name) ?? busyCells.get(name);
    if (kept !== undefined && !kept.unreadable && isCellOf(kept, spec)) return kept;
    const cell = new Cell(name, spec);
    load(cell);
    return cell;
  }

  /** The value changed: save it, and keep trying until it is on disk. */
  function queueWrite<T>(cell: Cell<T>): void {
    if (isRemoved(cell.name)) return;
    cell.revision += 1;
    unsaved.set(cell.name, cell);
    scheduleWrite(cell);
  }

  function isRemoved(name: DocumentName): boolean {
    return [...removed].some((id) => name.startsWith(profileDocumentPrefix(id)));
  }

  function scheduleWrite<T>(cell: Cell<T>): void {
    if (cell.writeQueued) return;
    cell.writeQueued = true;
    void runFor(cell, async () => {
      // Writes the newest value when the turn comes, so a burst of updates costs one write.
      cell.writeQueued = false;
      await writeNow(cell);
    });
  }

  /** Writes `value` as the cell's document. `landed` settles when the write really ends. */
  function sendWrite<T>(cell: Cell<T>, value: T): HeldCall<void> {
    let call: HeldCall<void> | null = null;
    const documents = {
      write(name: DocumentName, text: string): Promise<void> {
        call = bridge.documents.write(name, text);
        return call.answer;
      },
    };
    const answer = saveDocument(documents, cell.name, cell.spec, value);
    const landed = answer.catch((error: unknown) => {
      if (call === null) throw error;
      return call.landed;
    });
    landed.catch(() => undefined);
    return { answer, landed };
  }

  async function writeNow<T>(cell: Cell<T>): Promise<void> {
    if (isRemoved(cell.name)) return;
    const { revision } = cell;
    const call = sendWrite(cell, cell.value);
    try {
      await call.answer;
      wrote(cell, revision);
      return;
    } catch (error) {
      reportWrite(cell, error);
    }
    // A write past its deadline may still land. Until it ends, no later read or write of this
    // document passes it, so the disk never takes an older value after a newer one.
    try {
      await call.landed;
      wrote(cell, revision);
    } catch (error) {
      reportWrite(cell, error);
      retryLater(cell);
    }
  }

  /** The value of `revision` is on disk. */
  function wrote<T>(cell: Cell<T>, revision: number): void {
    cell.savedRevision = Math.max(cell.savedRevision, revision);
    cell.failures = 0;
    if (!cell.dirty) forgetUnsaved(cell);
    clearProblem(cell.name);
  }

  function reportWrite<T>(cell: Cell<T>, error: unknown): void {
    // A profile removed while its write was on the way has nothing left to report.
    if (!isRemoved(cell.name)) reportProblem(cell.name, 'write', error);
  }

  function forgetUnsaved<T>(cell: Cell<T>): void {
    cell.cancelRetry?.();
    cell.cancelRetry = null;
    if (unsaved.get(cell.name) === cell) unsaved.delete(cell.name);
  }

  function retryLater<T>(cell: Cell<T>): void {
    if (cell.cancelRetry !== null || isRemoved(cell.name)) return;
    const wait = Math.min(FIRST_RETRY_MS * 2 ** cell.failures, LAST_RETRY_MS);
    cell.failures += 1;
    cell.cancelRetry = timers.setTimeout(() => {
      cell.cancelRetry = null;
      if (cell.dirty) scheduleWrite(cell);
    }, wait);
  }

  /** Writes every unsaved document now, such as before quitting or leaving a child. */
  function writeUnsaved(): void {
    // A cell with work queued or running already has its write on the way.
    for (const cell of unsaved.values()) if (cell.tasks === 0) scheduleWrite(cell);
  }

  /** Drops what was waiting to be saved for a removed profile, so nothing brings its files back. */
  function dropProfileWrites(profileId: string): void {
    const prefix = profileDocumentPrefix(profileId);
    for (const cell of unsaved.values()) if (cell.name.startsWith(prefix)) forgetUnsaved(cell);
    for (const target of problems.keys()) if (target.startsWith(prefix)) problems.delete(target);
    problems.delete(`pictures/${profileId}`);
  }

  function change<T>(cell: Cell<T>, update: Update<T>): void {
    // A non-required cell whose read failed is never written; drop updates immediately without
    // enqueueing work on the dead cell.
    if (!cell.required && cell.unreadable) return;
    if (cell.loaded && cell.early.length === 0) {
      // Parsing first throws on a bad value before anything changes, and applies the schema's trims.
      cell.value = cell.spec.schema.parse(applyUpdate(cell.value, update));
      queueWrite(cell);
      emit();
      return;
    }
    // An update before the load finishes applies to the loaded value, not to the defaults. It
    // joins the document's queue now, right behind the read, so a later read of the same
    // document, such as when the profile is chosen again, waits until this update is on disk.
    cell.early.push({ apply: (current) => applyUpdate(current, update) });
    if (cell.early.length > 1) return;
    void runFor(cell, async () => {
      await cell.ready;
      if (!cell.loaded) {
        // The read failed, so there is no saved value to apply these updates to. They are dropped,
        // as is any later update until a fresh cell reads the file, and the screen says it did
        // not open.
        cell.early.length = 0;
        return;
      }
      let changed = false;
      for (const early of cell.early.splice(0)) {
        try {
          cell.value = cell.spec.schema.parse(early.apply(cell.value));
          changed = true;
        } catch (error) {
          // A bad value can no longer throw to the caller, so it is logged as the bug it is.
          console.error(error);
        }
      }
      if (!changed || isRemoved(cell.name)) return;
      // Unsaved until it lands, as in queueWrite, so a write that fails is tried again.
      cell.revision += 1;
      unsaved.set(cell.name, cell);
      emit();
      await writeNow(cell);
    });
  }

  function reportProblem(target: string, operation: SaveProblem['operation'], error: unknown): BridgeError {
    const bridgeError = toBridgeError(error);
    // Set again at the end, so the snapshot shows the newest.
    problems.delete(target);
    problems.set(target, { target, operation, code: bridgeError.code, message: bridgeError.message });
    emit();
    return bridgeError;
  }

  function clearProblem(target: string): void {
    if (problems.delete(target)) emit();
  }

  // ---- profiles ---------------------------------------------------------------------------

  function openProfile(profileId: string): OpenProfile {
    const band = profiles.value.profiles.find((p) => p.id === profileId)?.band;
    return {
      profileId,
      settings: openCell(documentNames.settings(profileId), settingsDocument),
      progress: openCell(documentNames.progress(profileId), progressDocumentForBand(band)),
      activityStates: new Map(),
      play: openCell(documentNames.play(profileId), playDocument),
      meter: createPlayMeter(),
      unsavedPlayMs: 0,
    };
  }

  function activate(profileId: string | null): void {
    pausePlay();
    writeUnsaved();
    const left = activeProfile();
    // The child in view becomes the player with the documents already held for them, so the
    // two never hold different copies.
    const held = viewed !== null && viewed.profileId === profileId && !isUnreadable(viewed) ? viewed : null;
    profileSlot = profileId === null ? { kind: 'none' } : { kind: 'active', profile: held ?? openProfile(profileId) };
    if (viewId === null) return;
    if (viewId === profileId) viewed = null;
    else if (left?.profileId === viewId) viewed = left;
  }

  function viewProfile(profileId: string | null): void {
    if (profileId !== null && !isListed(profileId)) throw new Error(`No profile with id ${profileId}.`);
    const shown = profileInView();
    if (profileId === viewId && (shown === null || !isUnreadable(shown))) return;
    viewId = profileId;
    viewed = profileId === null || activeProfile()?.profileId === profileId ? null : openProfile(profileId);
    emit();
  }

  function requireInView(what: string): OpenProfile {
    const shown = profileInView();
    if (shown === null) throw new Error(`${what} needs a child in view.`);
    return shown;
  }

  function chooseProfile(profileId: string | null): void {
    if (profileSlot.kind !== 'unopened' && (activeProfile()?.profileId ?? null) === profileId) return;
    if (profileId !== null && !profiles.value.profiles.some((p) => p.id === profileId)) {
      throw new Error(`No profile with id ${profileId}.`);
    }
    activate(profileId);
    change(app, { lastActiveProfileId: profileId });
    emit();
  }

  function requireActive(what: string): OpenProfile {
    const active = activeProfile();
    if (active === null) throw new Error(`${what} needs an active profile.`);
    return active;
  }

  function updateSettings(update: Update<Settings>): void {
    updateSettingsOf(requireActive('updateSettings'), update);
  }

  function updateSettingsOf(profile: OpenProfile, update: Update<Settings>): void {
    const unlimited = profile.settings.loaded && profile.settings.value.sessionLengthMinutes === null;
    change(profile.settings, update);
    // A limit set partway through a day counts from now, not from what was played without one.
    if (unlimited && profile.settings.value.sessionLengthMinutes !== null) {
      countPlay(profile, profile.meter.stop(clock.monotonic()));
      profile.play.value = { ...profile.play.value, day: today(), playedMs: 0, grantedMs: 0 };
      savePlay(profile, true);
    }
  }

  // ---- play time --------------------------------------------------------------------------

  function today(): string {
    return localDateKey(new Date(clock.now()));
  }

  /** The play document's totals as they stand today: those of another day are spent. */
  function playToday(active: OpenProfile): PlayDocument {
    const { value } = active.play;
    const day = today();
    return value.day === day ? value : { ...value, day, playedMs: 0, grantedMs: 0 };
  }

  function countPlay(active: OpenProfile, ms: number): void {
    const { play, settings } = active;
    if (ms <= 0 || settings.value.sessionLengthMinutes === null) return;
    // A load in progress would replace what is counted now. One that failed counts in memory only.
    if (!play.loaded && !play.unreadable) return;
    const record = playToday(active);
    play.value = { ...record, playedMs: record.playedMs + ms };
    active.unsavedPlayMs += ms;
    if (active.unsavedPlayMs >= PLAY_SAVE_MS) savePlay(active);
  }

  /** Queues the play document. No snapshot shows it, so nothing re-renders. */
  function savePlay(active: OpenProfile, changed = active.unsavedPlayMs > 0): void {
    if (!changed || !active.play.loaded) return;
    active.unsavedPlayMs = 0;
    queueWrite(active.play);
  }

  function notePlay(): void {
    const active = activeProfile();
    if (active !== null) countPlay(active, active.meter.input(clock.monotonic()));
  }

  function pausePlay(): void {
    const active = activeProfile();
    if (active === null) return;
    countPlay(active, active.meter.stop(clock.monotonic()));
    savePlay(active);
  }

  /** The active profile with the play up to now counted, or null. */
  function countedProfile(): OpenProfile | null {
    const active = activeProfile();
    if (active !== null) countPlay(active, active.meter.upTo(clock.monotonic()));
    return active;
  }

  function isListed(profileId: string): boolean {
    return profiles.value.profiles.some((p) => p.id === profileId);
  }

  /**
   * Writes the profile list and waits for the write to really end, past any deadline. The caller
   * runs in the list's queue, so no other write of the list can pass this one.
   */
  async function writeProfileList(value: ProfilesDocument): Promise<BridgeResult<void>> {
    const { revision } = profiles;
    try {
      await sendWrite(profiles, value).landed;
      wrote(profiles, revision);
      return { ok: true, value: undefined };
    } catch (error) {
      return { ok: false, error: toBridgeError(error) };
    }
  }

  function createProfile(profile: NewProfile): Promise<BridgeResult<Profile>> {
    return addProfile(newProfileId(), profile);
  }

  function addProfile(id: string, profile: NewProfile): Promise<BridgeResult<Profile>> {
    if (!profiles.loaded) throw new Error('Adding a profile needs the profile list open.');
    const withCreated = (current: ProfilesDocument): ProfilesDocument =>
      profilesDocument.schema.parse({ ...current, profiles: [...current.profiles, { ...profile, id }] });
    // A bad field or a full list throws here, before anything is written.
    withCreated(profiles.value);
    return runFor(profiles, async (): Promise<BridgeResult<Profile>> => {
      let next: ProfilesDocument;
      try {
        // Checked again on the list as it is now: another creation may have filled it meanwhile.
        next = withCreated(profiles.value);
      } catch (error) {
        return { ok: false, error: reportProblem(profiles.name, 'write', error) };
      }
      const written = await writeProfileList(next);
      if (!written.ok) return { ok: false, error: reportProblem(profiles.name, 'write', written.error) };
      // The saved entry, with the schema's trims. `next` always holds it; the fallback is for the types.
      const created = next.profiles.find((p) => p.id === id) ?? { ...profile, id };
      // Memory may have taken an update while the list was saved. A write queued for it runs next.
      profiles.value = { ...profiles.value, profiles: [...profiles.value.profiles, created] };
      // An adopted id may be one removed earlier in this session, whose files stayed.
      removed.delete(id);
      emit();
      return { ok: true, value: created };
    });
  }

  async function deleteProfile(profileId: string): Promise<BridgeResult<void>> {
    if (!profiles.loaded || !isListed(profileId)) {
      return { ok: false, error: new BridgeError('not-found', `No profile with id ${profileId}.`) };
    }
    const without = (current: ProfilesDocument) => ({
      ...current,
      profiles: current.profiles.filter((p) => p.id !== profileId),
    });
    const result = await runFor(profiles, async (): Promise<BridgeResult<void>> => {
      // An earlier removal of the same profile already saved the list without it.
      if (!isListed(profileId)) return { ok: true, value: undefined };
      const written = await writeProfileList(without(profiles.value));
      if (!written.ok) return written;
      profiles.value = without(profiles.value);
      removed.add(profileId);
      dropProfileWrites(profileId);
      if (viewId === profileId) {
        viewId = null;
        viewed = null;
      }
      if (activeProfile()?.profileId === profileId) chooseProfile(null);
      if (profileSlot.kind === 'unopened' && profileSlot.profileId === profileId) profileSlot = { kind: 'none' };
      if (app.value.lastActiveProfileId === profileId) change(app, { lastActiveProfileId: null });
      emit();
      deleteFiles(profileId);
      return { ok: true, value: undefined };
    });
    if (!result.ok) return { ok: false, error: reportProblem(`profile/${profileId}`, 'remove-profile', result.error) };
    return result;
  }

  /**
   * Deletes a removed profile's documents and pictures, once, after any work already queued for
   * them ends, so none brings a file back. A failure leaves the files on disk, unlisted and never
   * read again: nothing but an adult's confirmed removal deletes stored data.
   */
  function deleteFiles(profileId: string): void {
    void queues.run(`removed/${profileId}`, async () => {
      await Promise.all([queues.settled(`profile/${profileId}/`), queues.settledKey(`pictures/${profileId}`)]);
      try {
        await bridge.documents.removeProfile(profileId);
      } catch {
        // Left on disk. See the doc comment.
      }
    });
  }

  async function setKioskLock(on: boolean): Promise<BridgeResult<void>> {
    if (app.value.kioskLock !== on) change(app, { kioskLock: on });
    try {
      await bridge.window.setKioskLock(on);
      clearProblem('window');
      return { ok: true, value: undefined };
    } catch (error) {
      return { ok: false, error: reportProblem('window', 'kiosk-lock', error) };
    }
  }

  // ---- activity state ---------------------------------------------------------------------

  /** `reopen` reads a state whose last read failed again, for the activity's "try again". */
  function activityCell<S>(
    profile: OpenProfile,
    activityId: string,
    spec: DocumentSpec<ActivityStateDocument<S>>,
    reopen = false,
  ) {
    const existing = profile.activityStates.get(activityId);
    if (existing !== undefined) {
      if (!isCellOf(existing, spec)) {
        throw new Error(`Activity ${activityId} opened its state with two different specs. Define the spec once.`);
      }
      if (!(reopen && existing.unreadable)) return existing;
    }
    const cell = openCell(documentNames.activity(profile.profileId, activityId), spec);
    profile.activityStates.set(activityId, cell);
    return cell;
  }

  // ---- pictures ---------------------------------------------------------------------------

  function picturesFor(profileId: string): ProfilePictures {
    const key = `pictures/${profileId}`;

    async function read<T>(name: 'list' | 'read', task: () => Promise<T>): Promise<BridgeResult<T>> {
      // A gallery reopened during a delete must see its outcome, even after the UI deadline.
      // Time the read itself only once all earlier writes to this profile have landed.
      await queues.settledKey(key);
      try {
        const value = await withDeadline(task(), SESSION_CALL_DEADLINE_MS, timers, `The bridge call pictures.${name}`);
        return { ok: true, value };
      } catch (error) {
        return { ok: false, error: toBridgeError(error) };
      }
    }

    function write<T>(operation: PictureWrite, task: () => Promise<T>): Promise<BridgeResult<T>> {
      if (removed.has(profileId)) {
        const error = new BridgeError('not-found', 'The profile was removed.');
        return Promise.resolve({ ok: false, error: reportProblem(key, operation, error) });
      }
      const landed = queues.run(key, async (): Promise<BridgeResult<T>> => {
        try {
          const value = await task();
          clearProblem(key);
          return { ok: true, value };
        } catch (error) {
          return { ok: false, error: reportProblem(key, operation, error) };
        }
      });
      // Only the caller's wait may expire. Keep the real mutation in the queue so a list,
      // retry or profile removal cannot pass it. Gallery actions need the result for Undo.
      if (operation !== 'save-picture' && operation !== 'purge-picture') return landed;
      return withDeadline(landed, SESSION_CALL_DEADLINE_MS, timers, `The picture call ${operation}`).catch(
        (error: unknown): BridgeResult<T> => ({ ok: false, error: reportProblem(key, operation, error) }),
      );
    }

    const store = bridge.pictures;
    return {
      profileId,
      list: (place) => read('list', () => store.list(profileId, place)),
      read: (id, file) => read('read', () => store.read(profileId, id, file)),
      save: (input) => write('save-picture', () => store.save(profileId, input)),
      copy: (id, destinationId) => write('copy-picture', () => store.copy(profileId, id, destinationId)),
      trash: (id, deletionId) => write('trash-picture', () => store.trash(profileId, id, deletionId)),
      restore: (id) => write('restore-picture', () => store.restore(profileId, id)),
      purge: (id, deletionId) => write('purge-picture', () => store.purge(profileId, id, deletionId)),
    };
  }

  function worksFor(profileId: string): ProfileWorks {
    const key = `pictures/${profileId}`;

    async function read<T>(name: string, task: () => Promise<T>): Promise<BridgeResult<T>> {
      await queues.settledKey(key);
      try {
        const value = await withDeadline(task(), SESSION_CALL_DEADLINE_MS, timers, `The bridge call works.${name}`);
        return { ok: true, value };
      } catch (error) {
        return { ok: false, error: toBridgeError(error) };
      }
    }

    function write<T>(operation: WorkWrite, task: () => Promise<T>): Promise<BridgeResult<T>> {
      if (removed.has(profileId)) {
        const error = new BridgeError('not-found', 'The profile was removed.');
        return Promise.resolve({ ok: false, error: reportProblem(key, operation, error) });
      }
      const landed = queues.run(key, async (): Promise<BridgeResult<T>> => {
        try {
          const value = await task();
          clearProblem(key);
          return { ok: true, value };
        } catch (error) {
          return { ok: false, error: reportProblem(key, operation, error) };
        }
      });
      if (operation !== 'save-work' && operation !== 'purge-work') return landed;
      return withDeadline(landed, SESSION_CALL_DEADLINE_MS, timers, `The work call ${operation}`).catch(
        (error: unknown): BridgeResult<T> => ({ ok: false, error: reportProblem(key, operation, error) }),
      );
    }

    const store = bridge.works;
    return {
      profileId,
      list: (kind, place) => read('list', () => store.list(profileId, kind, place)),
      readData: (kind, id) => read('readData', () => store.readData(profileId, kind, id)),
      readThumbnail: (kind, id) => read('readThumbnail', () => store.readThumbnail(profileId, kind, id)),
      listAssets: (kind, id) => read('listAssets', () => store.listAssets(profileId, kind, id)),
      readAsset: (kind, id, assetId) => read('readAsset', () => store.readAsset(profileId, kind, id, assetId)),
      save: (kind, input) => write('save-work', () => store.save(profileId, kind, input)),
      copy: (kind, id, destinationId) => write('copy-work', () => store.copy(profileId, kind, id, destinationId)),
      trash: (kind, id, deletionId) => write('trash-work', () => store.trash(profileId, kind, id, deletionId)),
      restore: (kind, id) => write('restore-work', () => store.restore(profileId, kind, id)),
      purge: (kind, id, deletionId) => write('purge-work', () => store.purge(profileId, kind, id, deletionId)),
    };
  }

  /** The documents held for a profile, when it is the player or the child in view. */
  function heldProfile(profileId: string): OpenProfile | null {
    const active = activeProfile();
    if (active?.profileId === profileId) return active;
    return viewed?.profileId === profileId ? viewed : null;
  }

  /**
   * The writes of one child. The cell is chosen at write time: the one held for that child, else
   * one opened just for the write, which reads the file first and leaves once it is saved.
   */
  function writesFor(profileId: string): ProfileWrites {
    function changeProgress(apply: (current: ProgressDocument) => ProgressDocument): void {
      // A removed child is off the list, and nothing may bring their files back.
      if (!isListed(profileId)) return;
      const held = heldProfile(profileId);
      const band = profiles.value.profiles.find((p) => p.id === profileId)?.band;
      change(held?.progress ?? openCell(documentNames.progress(profileId), progressDocumentForBand(band)), apply);
    }
    return {
      recordRound(activityId, outcome, difficulty, missed) {
        const finishedAt = new Date(clock.now());
        changeProgress((current) => recordRound(current, activityId, outcome, finishedAt, difficulty, missed));
      },
      recordStep(activityId, reachedStep) {
        const finishedAt = new Date(clock.now());
        changeProgress((current) => recordStep(current, activityId, reachedStep, finishedAt));
      },
      recordPracticeDay(activityId) {
        const practicedAt = new Date(clock.now());
        if (!isSafeId(activityId)) throw new RangeError(`activityId must be a safe id: ${JSON.stringify(activityId)}`);
        if (!isListed(profileId)) return;
        const held = heldProfile(profileId);
        if (held !== null && held.progress.loaded && held.progress.early.length === 0) {
          const day = localDateKey(practicedAt);
          if (held.progress.value.activities[activityId]?.daysPracticed.includes(day) === true) return;
        }
        changeProgress((current) => recordPracticeDay(current, activityId, practicedAt));
      },
      updateActivityState(activityId, spec, update) {
        if (!isListed(profileId)) return;
        const held = heldProfile(profileId);
        const cell =
          held === null
            ? openCell(documentNames.activity(profileId, activityId), spec)
            : activityCell(held, activityId, spec);
        change(cell, (current) => ({ ...current, state: update(current.state) }));
      },
    };
  }

  function openStateOf<S>(
    profile: OpenProfile,
    activityId: string,
    spec: DocumentSpec<ActivityStateDocument<S>>,
  ): void {
    const before = profile.activityStates.get(activityId);
    if (activityCell(profile, activityId, spec, true) !== before) emit();
  }

  // ---- backup -----------------------------------------------------------------------------

  /** A read of the backup's, with the deadline every other read of the session has. */
  function timed<A extends unknown[], T>(what: string, call: (...args: A) => Promise<T>): (...args: A) => Promise<T> {
    return (...args) => withDeadline(call(...args), SESSION_CALL_DEADLINE_MS, timers, `The bridge call ${what}`);
  }

  const stored = {
    documents: {
      read: timed('documents.read', (name: DocumentName) => options.bridge.documents.read(name)),
      readBackup: timed('documents.readBackup', (name: DocumentName) => options.bridge.documents.readBackup(name)),
      activities: timed('documents.activities', (id: string) => options.bridge.documents.activities(id)),
    },
    pictures: {
      profiles: timed('pictures.profiles', () => options.bridge.pictures.profiles()),
      list: timed('pictures.list', (id: string, place: PicturePlace) => options.bridge.pictures.list(id, place)),
      read: timed('pictures.read', (profileId: string, id: string, file: PictureFile) =>
        options.bridge.pictures.read(profileId, id, file),
      ),
    },
    works: {
      list: timed('works.list', (id: string, kind: WorkKind, place: WorkPlace) =>
        options.bridge.works.list(id, kind, place),
      ),
      readData: timed('works.readData', (profileId: string, kind: WorkKind, id: string) =>
        options.bridge.works.readData(profileId, kind, id),
      ),
      readThumbnail: timed('works.readThumbnail', (profileId: string, kind: WorkKind, id: string) =>
        options.bridge.works.readThumbnail(profileId, kind, id),
      ),
      listAssets: timed('works.listAssets', (profileId: string, kind: WorkKind, id: string) =>
        options.bridge.works.listAssets(profileId, kind, id),
      ),
      readAsset: timed('works.readAsset', (profileId: string, kind: WorkKind, id: string, assetId: string) =>
        options.bridge.works.readAsset(profileId, kind, id, assetId),
      ),
    },
  };

  async function createFamilyBackup(appVersion: string): Promise<BridgeResult<FamilyBackup>> {
    await flush();
    const family = { profiles: profiles.value.profiles, appVersion, now: clock.now() };
    try {
      const backup = await createBackup(stored, family);
      return { ok: true, value: { ...backup, unsavedChanges: unsaved.size > 0 } };
    } catch (error) {
      return { ok: false, error: toBridgeError(error) };
    }
  }

  /** In a queue of its own, so quitting and a search for lost pictures wait for it. */
  function restoreFamilyBackup(bytes: Uint8Array): Promise<RestoreResult> {
    const { documents, pictures } = options.bridge;
    return queues.run('restore', () =>
      restoreBackup(
        {
          documents: {
            write: (name, text) => documents.write(name, text),
            removeProfile: (profileId) => documents.removeProfile(profileId),
          },
          pictures: { save: (profileId, input) => pictures.save(profileId, input) },
          works: { save: (profileId, kind, input) => options.bridge.works.save(profileId, kind, input) },
        },
        bytes,
        { profileCount: profiles.value.profiles.length, addProfile },
      ),
    );
  }

  function findOrphans(): Promise<BridgeResult<OrphanedFolder[]>> {
    return queues.run('restore', async (): Promise<BridgeResult<OrphanedFolder[]>> => {
      try {
        const found = await findOrphanedFolders(stored.pictures, profiles.value.profiles);
        return { ok: true, value: found.filter((folder) => !removed.has(folder.profileId)) };
      } catch (error) {
        return { ok: false, error: toBridgeError(error) };
      }
    });
  }

  function flush(): Promise<void> {
    const active = countedProfile();
    if (active !== null) savePlay(active);
    writeUnsaved();
    return queues.settled();
  }

  // ---- the store --------------------------------------------------------------------------

  /**
   * Reads the required documents that are not open yet, and once both are, makes the last active
   * profile active and turns kiosk lock back on. With either unreadable it returns, and the status
   * says `unavailable`. `before` is work that must finish before a profile becomes active, such
   * as reading the test info that fixes the seed of the first round.
   */
  async function open(queued: boolean, before?: Promise<void>): Promise<void> {
    await Promise.all([
      app.loaded ? undefined : readInto(app, queued),
      profiles.loaded ? undefined : readInto(profiles, queued),
      before,
    ]);
    if (!app.loaded || !profiles.loaded) {
      startup = { kind: 'unavailable', retrying: null };
      emit();
      return;
    }
    startup = { kind: 'open' };
    const last = app.value.lastActiveProfileId;
    if (last !== null && profiles.value.profiles.some((p) => p.id === last)) activate(last);
    if (app.value.kioskLock) void setKioskLock(true);
    emit();
    const active = activeProfile();
    await Promise.all([active?.settings.ready, active?.progress.ready, active?.play.ready]);
  }

  audio?.onVolumeChange(onEngineVolume);

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => snapshot,

    async start() {
      if (startup.kind !== 'idle') throw new Error('The session already started.');
      startup = { kind: 'starting' };
      const info = (async () => {
        try {
          testInfo = (await bridge.info()).test ?? null;
        } catch {
          // Not a test run, or a bridge that could not say: the app runs as usual.
        }
      })();
      await open(true, info);
    },

    retryStart() {
      if (startup.kind === 'idle') throw new Error('The session has not started.');
      if (startup.kind !== 'unavailable') return Promise.resolve();
      if (startup.retrying !== null) return startup.retrying;
      const promise = open(false).finally(() => {
        if (startup.kind === 'unavailable') startup = { kind: 'unavailable', retrying: null };
      });
      startup = { kind: 'unavailable', retrying: promise };
      return promise;
    },

    flush,
    hasPendingWork: () => queues.busy() || unsaved.size > 0 || (activeProfile()?.unsavedPlayMs ?? 0) > 0,

    updateApp: (update) => change(app, update),

    setKioskLock,

    createProfile,
    adoptProfile: addProfile,

    updateProfile(profileId, update) {
      change(profiles, (current) => {
        const index = current.profiles.findIndex((p) => p.id === profileId);
        const profile = current.profiles[index];
        if (profile === undefined) throw new Error(`No profile with id ${profileId}.`);
        const next = applyUpdate<NewProfile>(profile, update);
        const list = current.profiles.with(index, { ...next, id: profileId });
        return { ...current, profiles: list };
      });
    },

    async saveProfile(profileId, update, definitions = []) {
      if (!profiles.loaded) throw new Error('Saving a profile needs the profile list open.');
      const initialIndex = profiles.value.profiles.findIndex((p) => p.id === profileId);
      const initialProfile = profiles.value.profiles[initialIndex];
      if (initialProfile === undefined) {
        return { ok: false, error: new BridgeError('not-found', `No profile with id ${profileId}.`) };
      }
      const preview = profileSchema.parse({ ...applyUpdate<NewProfile>(initialProfile, update), id: profileId });

      if (preview.band !== initialProfile.band && definitions.length > 0) {
        const settingsCell =
          heldProfile(profileId)?.settings ?? openCell(documentNames.settings(profileId), settingsDocument);
        const settingsResult = await runFor(settingsCell, async (): Promise<BridgeResult<void>> => {
          await settingsCell.ready;
          if (!settingsCell.loaded) {
            return {
              ok: false,
              error: reportProblem(settingsCell.name, 'write', new BridgeError('io', 'Settings could not be loaded.')),
            };
          }
          const repaired = ensureVisibleForBand(definitions, preview.band, settingsCell.value);
          if (repaired.restored.length === 0) return { ok: true, value: undefined };
          const nextSettings = settingsCell.spec.schema.parse({ ...settingsCell.value, ...repaired.next });
          const nextRevision = settingsCell.revision + 1;
          try {
            await sendWrite(settingsCell, nextSettings).landed;
            settingsCell.value = nextSettings;
            settingsCell.revision = nextRevision;
            wrote(settingsCell, nextRevision);
            emit();
            return { ok: true, value: undefined };
          } catch (error) {
            return { ok: false, error: reportProblem(settingsCell.name, 'write', error) };
          }
        });
        if (!settingsResult.ok) return settingsResult;
      }

      return runFor(profiles, async (): Promise<BridgeResult<Profile>> => {
        const index = profiles.value.profiles.findIndex((p) => p.id === profileId);
        const current = profiles.value.profiles[index];
        if (current === undefined) {
          return { ok: false, error: new BridgeError('not-found', `No profile with id ${profileId}.`) };
        }
        let nextProfile: Profile;
        let nextList: ProfilesDocument;
        try {
          nextProfile = profileSchema.parse({ ...applyUpdate<NewProfile>(current, update), id: profileId });
          nextList = { ...profiles.value, profiles: profiles.value.profiles.with(index, nextProfile) };
        } catch (error) {
          return { ok: false, error: reportProblem(profiles.name, 'write', error) };
        }
        const written = await writeProfileList(nextList);
        if (!written.ok) return { ok: false, error: reportProblem(profiles.name, 'write', written.error) };
        const liveIndex = profiles.value.profiles.findIndex((p) => p.id === profileId);
        if (liveIndex !== -1) {
          profiles.value = { ...profiles.value, profiles: profiles.value.profiles.with(liveIndex, nextProfile) };
        }
        emit();
        return { ok: true, value: nextProfile };
      });
    },

    deleteProfile,
    chooseProfile,

    holdDefaultVolume,
    updateSettings,
    async readSettingsFor(profileId) {
      if (!isListed(profileId)) return null;
      const held = heldProfile(profileId);
      if (held !== null) {
        await readInto(held.settings);
        return held.settings.loaded ? held.settings.value : null;
      }
      const cell = openCell(documentNames.settings(profileId), settingsDocument);
      await readInto(cell);
      return cell.loaded ? cell.value : null;
    },
    updateSettingsFor(profileId, update) {
      if (!isListed(profileId)) return;
      const held = heldProfile(profileId);
      if (held !== null) {
        updateSettingsOf(held, update);
        return;
      }
      change(openCell(documentNames.settings(profileId), settingsDocument), update);
    },

    progressOf: (activityId) => snapshot.progress.activities[activityId],

    writesFor,

    openActivityState(activityId, spec) {
      openStateOf(requireActive('Activity state'), activityId, spec);
    },

    pictures: (profileId) => picturesFor(profileId ?? requireActive('pictures').profileId),
    works: (profileId) => worksFor(profileId ?? requireActive('works').profileId),

    viewProfile,
    updateViewedSettings: (update) => updateSettingsOf(requireInView('updateViewedSettings'), update),
    openViewedActivityState(activityId, spec) {
      openStateOf(requireInView('Activity state'), activityId, spec);
    },

    createBackup: createFamilyBackup,
    restoreBackup: restoreFamilyBackup,
    findOrphanedFolders: findOrphans,

    notePlay,
    pausePlay,

    playedMs() {
      const active = countedProfile();
      return active === null ? 0 : playToday(active).playedMs;
    },

    isSessionLimitReached() {
      const active = countedProfile();
      if (active === null) return false;
      const { playedMs, grantedMs } = playToday(active);
      return isSessionLimitReached(playedMs - grantedMs, active.settings.value.sessionLengthMinutes);
    },

    grantPlayTime(ms) {
      if (!Number.isFinite(ms) || ms <= 0) throw new RangeError('Granted play time must be a positive number of ms.');
      const active = countedProfile();
      if (active === null) return;
      const record = playToday(active);
      const limitMinutes = active.settings.value.sessionLengthMinutes;
      const limitMs = limitMinutes === null ? null : limitMinutes * 60_000;
      // Past the limit, the grant is a full block from now, not eaten by the overtime.
      const spent = limitMs !== null && record.playedMs - record.grantedMs >= limitMs;
      const grantedMs = Math.round(spent ? record.playedMs - limitMs + ms : record.grantedMs + ms);
      active.play.value = { ...record, grantedMs };
      savePlay(active, true);
    },
  };
}
