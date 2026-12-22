import type { PictureSummary, SavePictureInput } from '../../../core/platform/bridge.ts';
import type { BridgeResult } from '../../../app/session/sessionStore.ts';
import type { Scope } from '../../../core/activityKit/scope.ts';
import { PAPER, type PaintDocument } from '../../../core/paint/document.ts';
import { newPictureId } from '../../../core/storage/ids.ts';
import type { StudioDocument } from './studioDocument.ts';

const PAPER_PACKED = new Uint32Array(new Uint8ClampedArray([PAPER.r, PAPER.g, PAPER.b, PAPER.a]).buffer)[0] ?? 0;

/** Whether the document is untouched blank paper with no coloring page mask. */
function isBlankPaper(doc: PaintDocument): boolean {
  if (doc.mask !== null) return false;
  const data = doc.paint.data;
  const pixels = new Uint32Array(data.buffer, data.byteOffset, doc.width * doc.height);
  for (let i = 0; i < pixels.length; i++) {
    if (pixels[i] !== PAPER_PACKED) return false;
  }
  return true;
}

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

/** A picture in the studio and where it stands with the gallery. */
export interface KeptPicture {
  readonly studio: StudioDocument;
  /** The gallery picture it saves to, or null before its first save. */
  readonly id: string | null;
  /** The studio version the gallery already has. A picture opened from the gallery has its current version. */
  readonly savedVersion: number;
}

export interface EncodeOptions {
  /** Skip the worker and encode the fresh snapshot directly on the main thread. */
  readonly onThisThread?: boolean;
}

export interface AutosaveOptions {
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
  readonly encode: (studio: StudioDocument, options?: EncodeOptions) => Promise<EncodedPicture>;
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
 * Whether anything is unsaved comes from counting: the studio's version counts every committed
 * change, and a stroke still open counts as unsaved until `keep` commits it.
 */
export class Autosaver {
  private picture: StudioDocument;
  /** The gallery id every save of this picture uses. */
  private id: string;
  /** Whether a save of this picture has landed, so the gallery has it. */
  private inGallery: boolean;
  private saved: number;
  private failingNow = false;
  /** When the oldest change no save has taken yet was made, or null when there is none. */
  private unsavedSince: number | null = null;
  private cancelTimer: () => void = () => undefined;
  private unsubscribe: () => void = () => undefined;
  private running: Promise<void> | null = null;
  private readonly options: AutosaveOptions;

  constructor(options: AutosaveOptions, picture: KeptPicture) {
    this.options = options;
    this.picture = picture.studio;
    this.id = picture.id ?? newPictureId();
    this.inGallery = picture.id !== null;
    this.saved = picture.savedVersion;
    this.watch();
  }

  /** The picture the saver holds. */
  get studio(): StudioDocument {
    return this.picture;
  }

  /** The gallery picture this one saves to, or null before its first save. */
  get pictureId(): string | null {
    return this.inGallery ? this.id : null;
  }

  /** A committed change the gallery does not have, or a stroke still open. */
  get hasUnsavedChanges(): boolean {
    return this.picture.stroking || this.hasUnsavedCommits;
  }

  /** Whether the newest save failed. A save that lands clears it. */
  get failing(): boolean {
    return this.failingNow;
  }

  private get hasUnsavedCommits(): boolean {
    if (this.picture.version === this.saved) return false;
    // Never create a brand-new gallery entry for blank white paper (e.g. undoing an untouched coloring page).
    if (!this.inGallery && isBlankPaper(this.picture.doc)) return false;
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
  async switchTo(next: KeptPicture): Promise<boolean> {
    for (;;) {
      if (!(await this.keep())) return false;
      // Another switch may have finished during that await. Its picture must be saved too.
      if (!this.hasUnsavedChanges) break;
    }
    this.unsubscribe();
    this.cancelTimer();
    this.picture = next.studio;
    this.unsavedSince = null;
    this.id = next.id ?? newPictureId();
    this.inGallery = next.id !== null;
    this.saved = next.savedVersion;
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
    if (!this.hasUnsavedCommits) return true;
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
    this.setFailing(!landed);
    // A change made while that save ran gets its own save. A failed save stops here.
    if (landed && this.hasUnsavedCommits) return this.flushPass(false);
    return landed;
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
    if (!this.hasUnsavedCommits) return;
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
      result = await this.options.save({ id: this.id, ...files });
    } catch {
      // A save that throws instead of reporting failed the same way.
      return failed();
    }
    if (!result.ok) return failed();
    // Only `switchTo` changes the picture, and it waits for this save, so it is still the one held.
    this.inGallery = true;
    this.saved = version;
    return 'saved';
  }
}
