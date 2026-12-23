/**
 * Bringing missed questions back. A missed question returns a few rounds later in the same
 * visit, and again in the next one, until the child answers it cleanly in a visit where it was
 * not missed. A question comes back only at a difficulty that can ask it: one the current level
 * cannot ask waits, without holding up the others. Pure: the shell keeps the queue and the
 * progress document keeps the saved keys.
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
  /** Questions a difficulty was searched for and could not ask, so it is not searched again. */
  readonly outOfReach: ReadonlySet<string>;
}

const reach = (difficulty: number, key: string) => `${String(difficulty)} ${key}`;

/** The queue as a visit starts, from the keys saved by earlier visits, oldest first. */
export function startReview(saved: readonly string[]): ReviewQueue {
  const due = saved.map((key, index) => ({ key, round: 1 + index * REVIEW_GAP }));
  return { due, missedThisVisit: new Set(), outOfReach: new Set() };
}

/** The questions that could come back in this round at this difficulty, the longest due first. */
export function wantedKeys(queue: ReviewQueue, round: number, difficulty: number): string[] {
  return queue.due
    .filter((due) => due.round <= round && !queue.outOfReach.has(reach(difficulty, due.key)))
    .map((due) => due.key);
}

/**
 * The queue and the saved keys after a round that asked `key`. `clean` is a round with no
 * mistakes and no hints. `unreached` are the wanted questions its difficulty could not ask.
 */
export function reviewAfter(
  queue: ReviewQueue,
  saved: readonly string[],
  asked: {
    readonly key: string;
    readonly round: number;
    readonly clean: boolean;
    readonly difficulty: number;
    readonly unreached: readonly string[];
  },
): { readonly queue: ReviewQueue; readonly missed: readonly string[] } {
  const { key, round, clean, difficulty, unreached } = asked;
  const outOfReach = new Set([...queue.outOfReach, ...unreached.map((each) => reach(difficulty, each))]);
  const due = queue.due.filter((entry) => entry.key !== key);
  const others = saved.filter((each) => each !== key);
  if (!clean) {
    return {
      queue: {
        due: [...due, { key, round: round + REVIEW_GAP }],
        missedThisVisit: new Set(queue.missedThisVisit).add(key),
        outOfReach,
      },
      missed: [...others, key].slice(-MAX_MISSED),
    };
  }
  return {
    queue: { due, missedThisVisit: queue.missedThisVisit, outOfReach },
    missed: queue.missedThisVisit.has(key) ? saved : others,
  };
}
