/**
 * What the app keeps of deleted and replaced pictures. A child can delete or paint over anything,
 * so no child-reachable call destroys the last copy: the picture moves to "recently deleted",
 * and only age, the size cap, or removing the whole profile destroys it. Every bridge
 * implementation decides with these functions, so they behave alike.
 */

/** How long a deleted picture stays. */
export const RECENTLY_DELETED_MS = 30 * 24 * 60 * 60 * 1000;

/** The most one profile's recently deleted pictures hold together. A painting is well under 1 MB. */
export const MAX_RECENTLY_DELETED_BYTES = 100 * 1024 * 1024;

export interface DeletedPicture {
  readonly id: string;
  /** Milliseconds since the epoch. */
  readonly deletedAt: number;
  /** Monotonic deletion sequence shared across pictures and works. Items from 0.4.0 without one count as 0 (older). */
  readonly deletedSeq?: number;
  /** The picture and thumbnail together. */
  readonly bytes: number;
}

/**
 * The ids to destroy: everything past the age limit, then the oldest until the rest fits the cap.
 * The most recently deleted picture stays whatever its size, so the delete a child just made can
 * always be undone. A date in the future, from a clock that was set back, counts as new.
 */
export function expiredDeletions(
  pictures: readonly DeletedPicture[],
  now: number,
  maxBytes: number = MAX_RECENTLY_DELETED_BYTES,
): string[] {
  const newestFirst = pictures.toSorted(
    (a, b) => b.deletedAt - a.deletedAt || (b.deletedSeq ?? 0) - (a.deletedSeq ?? 0) || a.id.localeCompare(b.id),
  );
  const expired: string[] = [];
  let total = 0;
  for (const [index, picture] of newestFirst.entries()) {
    total += picture.bytes;
    if (now - picture.deletedAt > RECENTLY_DELETED_MS || (index > 0 && total > maxBytes)) expired.push(picture.id);
  }
  return expired;
}

/**
 * Whether a save that overwrites a gallery picture keeps the version it replaces. Autosave writes
 * over a picture every few seconds, so not every version is worth keeping. These two are: the
 * picture as it was when a child opened it again, and a save that drops most of the picture, such
 * as after Start over. A PNG's size tracks how much is drawn on it.
 */
export function keepsReplacedVersion(change: {
  /** The full picture was read since its last save, as when a child opens it. */
  readonly opened: boolean;
  readonly before: Uint8Array;
  readonly after: Uint8Array;
}): boolean {
  const { before, after } = change;
  if (before.length === after.length && before.every((byte, index) => byte === after[index])) return false;
  return change.opened || after.length * 2 < before.length;
}
