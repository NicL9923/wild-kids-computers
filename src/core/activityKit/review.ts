/**
 * Bringing missed questions back. A missed question returns a few rounds later in the same
 * visit, and again in the next one, until the child answers it cleanly in a visit where it was
 * not missed. Pure: the shell keeps the queue and the progress document keeps the saved keys.
 */

/** Rounds between a miss and the question's return, and between two saved questions returning. */
export const REVIEW_GAP = 3;
/** The most missed questions an activity keeps. The oldest drop first. */
export const MAX_MISSED = 8;

interface Due {
  readonly key: string;
  /** The first round of the visit that may ask it. */
  readonly round: number;
}

export interface ReviewQueue {
  readonly due: readonly Due[];
  /** Questions missed in this visit, which stay saved for the next. */
  readonly missedThisVisit: ReadonlySet<string>;
}

/** The queue as a visit starts, from the keys saved by earlier visits, oldest first. */
export function startReview(saved: readonly string[]): ReviewQueue {
  return { due: saved.map((key, index) => ({ key, round: 1 + index * REVIEW_GAP })), missedThisVisit: new Set() };
}

/** The question to bring back in this round, or null. */
export function wantedKey(queue: ReviewQueue, round: number): string | null {
  return queue.due.find((due) => due.round <= round)?.key ?? null;
}

/**
 * The queue and the saved keys after a round that asked `key`. `clean` is a round with no
 * mistakes and no hints.
 */
export function reviewAfter(
  queue: ReviewQueue,
  saved: readonly string[],
  asked: { readonly key: string; readonly round: number; readonly clean: boolean },
): { readonly queue: ReviewQueue; readonly missed: readonly string[] } {
  const { key, round, clean } = asked;
  const due = queue.due.filter((entry) => entry.key !== key);
  const others = saved.filter((each) => each !== key);
  if (!clean) {
    return {
      queue: {
        due: [...due, { key, round: round + REVIEW_GAP }],
        missedThisVisit: new Set(queue.missedThisVisit).add(key),
      },
      missed: [...others, key].slice(-MAX_MISSED),
    };
  }
  return {
    queue: { due, missedThisVisit: queue.missedThisVisit },
    missed: queue.missedThisVisit.has(key) ? saved : others,
  };
}
