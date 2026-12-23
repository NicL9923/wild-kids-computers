import type { PictureSummary, SavePictureInput } from '../../../core/platform/bridge.ts';
import type { BridgeResult } from '../../../app/session/sessionStore.ts';
import type { Scope } from '../../../core/activityKit/scope.ts';
import { newPictureId } from '../../../core/storage/ids.ts';
import type { StudioDocument } from './studioDocument.ts';

export interface EncodedPicture {
  readonly png: Uint8Array;
  readonly thumbnail: Uint8Array;
}

/**
 * Thrown when an encoder transferred a picture snapshot to a worker that stopped before returning
 * it. Callers retry from a fresh consistent document snapshot once no stroke is open.
 */
export class EncodeSnapshotLostError extends Error {
  override readonly name = 'EncodeSnapshotLostError';
  constructor() {
    super('The picture snapshot was transferred to the worker before it finished.');
  }
}

type SaveOutcome = 'saved' | 'failed' | 'lost';

/** Where one sheet of paper stands with the gallery. */
interface Sheet {
  /** The gallery id every save of this sheet uses. */
  readonly id: string;
  /** Whether a save of this sheet has landed, so the gallery has it. */
  inGallery: boolean;
  /** The studio version the gallery already has. */
  saved: number;
}

/**
 * What the saver needs from a picture: a count of its committed changes, a way to commit the one
 * in progress, and whether there is anything on it worth a gallery entry.
 */
export interface SavablePicture {
  readonly version: number;
  /** Which sheet of paper is showing. Each saves to its own gallery picture. */
  readonly sheet: number;
  readonly stroking: boolean;
  /** Nothing has been made yet, so the gallery gets no new picture. */
  readonly blank: boolean;
  end(): void;
  subscribe(listener: () => void): () => void;
}

/** A picture and where it stands with the gallery. */
export interface KeptPicture<P extends SavablePicture = StudioDocument> {
  readonly studio: P;
  /** The gallery picture it saves to, or null before its first save. */
  readonly id: string | null;
  /** The studio version the gallery already has. A picture opened from the gallery has its current version. */
  readonly savedVersion: number;
}

export interface EncodeOptions {
  /** Skip the worker and encode the fresh snapshot directly on the main thread. */
  readonly onThisThread?: boolean;
}

export interface AutosaveOptions<P extends SavablePicture = StudioDocument> {
  readonly scope: Scope;
  /** How long painting must pause before a save, in milliseconds. */
  readonly delayMs: number;
  /**
   * How long the oldest unsaved change may wait when painting never pauses, in milliseconds. Once
   * it has waited this long, the next pen lift saves at once.
   */
  readonly maxWaitMs: number;
  /** Time in milliseconds that never jumps back, on the same timers as `scope`. */
  readonly now: () => number;
  /** The picture as gallery files. Take the pixels before the first await. Must end, as the effect runner's does. */
  readonly encode: (studio: P, options?: EncodeOptions) => Promise<EncodedPicture>;
  /** Must end: give it a deadline, as `boundedPictures` does. */
  readonly save: (input: SavePictureInput) => Promise<BridgeResult<PictureSummary>>;
  /** Hears when saving starts failing, and when a save lands again after that. */
  readonly onFailingChange?: (failing: boolean) => void;
}

/**
 * Keeps the studio's picture safe. It saves on its own, with no button and no file dialog: after
 * painting pauses, at a pen lift once painting has gone on for the longest wait, and before the
 * studio lets go of the picture. A new picture gets its id before
 * its first save, and every save sends it, so the first save creates the gallery picture and later
 * saves overwrite it, even a retry after a save that landed but answered too late. Saves never
 * overlap, and a change made during a save is saved right after it.
 *
 * The saver holds exactly one picture, and the only way to put another in its place is
 * `switchTo`, which first saves the one it holds. So a picture is never dropped unsaved: when a
 * save fails, the old picture stays, and the caller tells the child and the adult.
 *
 * A studio document can hold more than one sheet of paper: starting over takes a fresh one, and
 * undo brings the old one back. Each sheet saves to its own gallery picture, so a fresh sheet
 * never overwrites the old picture. Leave a sheet only through `turnPage`, which saves it first.
 *
 * Whether anything is unsaved comes from counting: the studio's version counts every committed
 * change, and a stroke still open counts as unsaved until `keep` commits it.
 */
export class Autosaver<P extends SavablePicture = StudioDocument> {
  private picture: P;
  /** The sheets of the picture it holds, by their number in the document. */
  private readonly sheets = new Map<number, Sheet>();
  private failingNow = false;
  /** When the oldest change no save has taken yet was made, or null when there is none. */
  private unsavedSince: number | null = null;
  private cancelTimer: () => void = () => undefined;
  private unsubscribe: () => void = () => undefined;
  private running: Promise<void> | null = null;
  private readonly options: AutosaveOptions<P>;

  constructor(options: AutosaveOptions<P>, picture: KeptPicture<P>) {
    this.options = options;
    this.picture = picture.studio;
    this.hold(picture);
    this.watch();
  }

  /** The picture the saver holds. */
  get studio(): P {
    return this.picture;
  }

  /** The gallery picture the sheet on screen saves to, or null before its first save. */
  get pictureId(): string | null {
    const sheet = this.sheet;
    return sheet.inGallery ? sheet.id : null;
  }

  /** A committed change the gallery does not have, or a stroke still open. */
  get hasUnsavedChanges(): boolean {
    return this.picture.stroking || this.hasUnsavedCommits;
  }

  /** Whether the newest save failed. A save that lands clears it. */
  get failing(): boolean {
    return this.failingNow;
  }

  private get sheet(): Sheet {
    const number = this.picture.sheet;
    let sheet = this.sheets.get(number);
    if (sheet === undefined) {
      sheet = { id: newPictureId(), inGallery: false, saved: -1 };
      this.sheets.set(number, sheet);
    }
    return sheet;
  }

  private hold(picture: KeptPicture<P>): void {
    this.sheets.clear();
    this.sheets.set(picture.studio.sheet, {
      id: picture.id ?? newPictureId(),
      inGallery: picture.id !== null,
      saved: picture.savedVersion,
    });
  }

  private get hasUnsavedCommits(): boolean {
    const sheet = this.sheet;
    if (this.picture.version === sheet.saved) return false;
    // Blank paper, with or without coloring page lines, never starts a gallery picture.
    if (!sheet.inGallery && this.picture.blank) return false;
    return true;
  }

  /**
   * Saves the sheet on screen, and only when that landed runs `turn`, which moves the document to
   * another sheet: starting over, or an undo or redo across it. Resolves to whether it turned.
   */
  async turnPage(turn: () => void): Promise<boolean> {
    if (!(await this.keep())) return false;
    turn();
    return true;
  }

  /**
   * Commits any stroke still open and saves every change. Resolves to true once the picture the
   * saver holds is fully saved, and to false when a save failed, so the caller keeps the picture.
   */
  async keep(): Promise<boolean> {
    for (;;) {
      const current = this.picture;
      current.end();
      if (!(await this.flush())) return false;
      if (this.picture === current && !this.hasUnsavedChanges) return true;
    }
  }

  /**
   * Saves the picture it holds, and only when that landed takes the next one. Resolves to whether
   * it switched. On false the old picture is still the one held, with its changes.
   */
  async switchTo(next: KeptPicture<P>): Promise<boolean> {
    for (;;) {
      if (!(await this.keep())) return false;
      // Another switch may have finished during that await. Its picture must be saved too.
      if (!this.hasUnsavedChanges) break;
    }
    this.unsubscribe();
    this.cancelTimer();
    this.picture = next.studio;
    this.unsavedSince = null;
    this.hold(next);
    this.watch();
    return true;
  }

  /** Stops watching the picture. It does not save; call `keep` first. */
  dispose(): void {
    this.unsubscribe();
    this.cancelTimer();
  }

  /** Saves now if any committed change is unsaved. Resolves to whether every save landed. */
  async flush(): Promise<boolean> {
    return this.flushPass(false);
  }

  private async flushPass(retriedLost: boolean): Promise<boolean> {
    this.cancelTimer();
    while (this.running !== null) await this.running;
    if (!this.hasUnsavedCommits) {
      this.setFailing(false);
      return true;
    }
    // A stroke or text preview may have started while waiting for the prior save to finish.
    if (this.picture.stroking) return false;
    const run = this.saveLatest(retriedLost);
    this.running = run.then(() => undefined);
    let outcome: SaveOutcome;
    try {
      outcome = await run;
    } finally {
      this.running = null;
    }
    if (outcome === 'lost') {
      // Wait for an active stroke to end rather than re-encoding mid-stroke preview pixels.
      if (this.picture.stroking) return false;
      if (!retriedLost) return this.flushPass(true);
    }
    const landed = outcome === 'saved';
    // A failed save loses nothing when the paper went blank while it ran.
    const safe = landed || !this.hasUnsavedCommits;
    this.setFailing(!safe);
    // A change made while that save ran gets its own save. A failed save stops here.
    if (landed && this.hasUnsavedCommits) return this.flushPass(false);
    return safe;
  }

  private watch(): void {
    this.unsubscribe = this.picture.subscribe(() => this.schedule());
    this.schedule();
  }

  /**
   * Saves once painting pauses for the delay. Painting that never pauses saves at the first pen
   * lift after the longest wait, and the snapshot is taken before the next stroke can start.
   */
  private schedule(): void {
    this.cancelTimer();
    if (!this.hasUnsavedCommits) {
      // Nothing left to save, such as after undoing back to blank paper, so nothing is failing.
      this.setFailing(false);
      return;
    }
    this.unsavedSince ??= this.options.now();
    if (this.picture.stroking) return;
    const left = this.unsavedSince + this.options.maxWaitMs - this.options.now();
    if (left <= 0 && this.running === null) {
      void this.flush();
      return;
    }
    const delay = Math.max(0, Math.min(this.options.delayMs, left));
    this.cancelTimer = this.options.scope.setTimeout(() => void this.flush(), delay);
  }

  private setFailing(failing: boolean): void {
    if (this.failingNow === failing) return;
    this.failingNow = failing;
    this.options.onFailingChange?.(failing);
  }

  /** Saves the newest version. Distinguishes a lost worker snapshot so `flush` can retry cleanly. */
  private async saveLatest(onThisThread: boolean): Promise<SaveOutcome> {
    const picture = this.picture;
    const sheet = this.sheet;
    const version = picture.version;
    // Changes made from here on start a new wait. A save that fails starts it again from then, so
    // a full disk is not retried at every pen lift.
    this.unsavedSince = null;
    const failed = (): SaveOutcome => {
      this.unsavedSince = this.options.now();
      return 'failed';
    };
    let files: EncodedPicture;
    try {
      files = await this.options.encode(picture, onThisThread ? { onThisThread: true } : undefined);
    } catch (error) {
      if (error instanceof EncodeSnapshotLostError) return 'lost';
      // The picture could not be turned into files. It stays unsaved, and leaving tries again.
      return failed();
    }
    let result: BridgeResult<PictureSummary>;
    try {
      result = await this.options.save({ id: sheet.id, ...files });
    } catch {
      // A save that throws instead of reporting failed the same way.
      return failed();
    }
    if (!result.ok) return failed();
    sheet.inGallery = true;
    sheet.saved = version;
    return 'saved';
  }
}
