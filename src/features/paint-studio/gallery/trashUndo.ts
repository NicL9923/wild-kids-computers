import type { Cancel } from '../../../core/activityKit/scheduler.ts';
import type { Scope } from '../../../core/activityKit/scope.ts';

export interface TrashOffer {
  readonly id: string;
  readonly deletionId: string | undefined;
  readonly focus: boolean;
  readonly restoring: boolean;
}

interface TrashUndoOptions {
  readonly scope: Scope;
  readonly undoMs: number;
  readonly purge: (id: string, deletionId: string | undefined) => void;
  readonly restore: (id: string) => Promise<boolean>;
  readonly onChange: (offer: TrashOffer | null) => void;
}

/**
 * One control, one restore at a time. A successful delete is only eligible for purge after
 * the screen acknowledges its offer and the offer then runs out, or a newer delete replaces it.
 * Unseen offers, and the offer on screen when the gallery closes, stay in storage across visits.
 */
export class TrashUndo {
  private readonly options: TrashUndoOptions;
  private readonly pending: TrashOffer[] = [];
  private current: TrashOffer | null = null;
  private expiry: Cancel | null = null;
  private closed = false;

  constructor(options: TrashUndoOptions) {
    this.options = options;
  }

  trashed(id: string, focus = false, deletionId?: string): void {
    if (this.closed) return;
    const offer = { id, deletionId, focus, restoring: false };
    // A new deletion replacing a visible offer takes priority over the rest of a recovery
    // batch. An unseen offer or a restore in flight still owns the control.
    if (this.expiry !== null) this.pending.unshift(offer);
    else this.pending.push(offer);
    if (this.current === null || this.expiry !== null) this.next();
  }

  visible(offer: TrashOffer): void {
    if (offer !== this.current || offer.restoring || this.expiry !== null) return;
    this.expiry = this.options.scope.setTimeout(() => this.next(), this.options.undoMs);
  }

  async bringBack(offer: TrashOffer): Promise<void> {
    if (offer !== this.current || offer.restoring) return;
    this.expiry?.();
    this.expiry = null;
    this.current = { ...offer, restoring: true };
    this.options.onChange(this.current);
    const restored = await this.options.restore(offer.id);
    if (this.closed) return;
    // Retry gets a fresh offer, even if the first timer would have expired during the write.
    if (!restored) this.pending.unshift({ ...offer });
    this.next();
  }

  /**
   * Stops without purging anything, not even the picture on offer: leaving the gallery must not
   * cut the offer short. It stays in the trash, and the next visit offers it again.
   */
  close(): void {
    this.closed = true;
    this.pending.length = 0;
    this.expiry?.();
    this.expiry = null;
    this.current = null;
  }

  private next(): void {
    if (this.expiry !== null && this.current !== null) {
      this.expiry();
      this.expiry = null;
      this.options.purge(this.current.id, this.current.deletionId);
    }
    this.current = this.pending.shift() ?? null;
    if (!this.closed) this.options.onChange(this.current);
  }
}
