/**
 * Bringing missed questions back. A missed question returns a few rounds later in the same
 * visit, and again in later visits, until the child answers it cleanly on CLEAN_DAYS_TO_RETIRE
 * (two) different local calendar days, neither the day it was missed. A clock moving backward
 * never retires a question. Old saved misses migrated from before schema v3 carry an unknown
 * miss day (`missedOn: null`) and still require two clean answers on two strictly increasing
 * local days. A question comes back only at a difficulty that can ask it: one the current level
 * cannot ask waits, without holding up the others. Pure: the shell keeps the queue and the
 * progress document keeps the saved entries.
 */

/** Rounds between a miss and the question's return, and between two saved questions returning. */
export const REVIEW_GAP = 3;
/** The most missed questions an activity keeps. The oldest drop first. */
export const MAX_MISSED = 8;
/** Distinct local calendar days of clean answers needed to retire a missed question. */
export const CLEAN_DAYS_TO_RETIRE = 2;

export interface MissedQuestion {
  readonly key: string;
  /** Local YYYY-MM-DD when the question was last missed, or null when migrated from before v3. */
  readonly missedOn: string | null;
  /** Distinct local YYYY-MM-DD days answered cleanly after the miss, ascending. */
  readonly cleanDays: readonly string[];
}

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

/**
 * The queue as a visit starts, from the missed questions saved by earlier visits, oldest first.
 * A question already answered cleanly on `today` waits until another local day.
 */
export function startReview(saved: readonly MissedQuestion[], today?: string): ReviewQueue {
  const pending = today === undefined ? saved : saved.filter((entry) => !entry.cleanDays.includes(today));
  const due = pending.map((entry, index) => ({ key: entry.key, round: 1 + index * REVIEW_GAP }));
  return { due, missedThisVisit: new Set(), outOfReach: new Set() };
}

/** The questions that could come back in this round at this difficulty, the longest due first. */
export function wantedKeys(queue: ReviewQueue, round: number, difficulty: number): string[] {
  return queue.due
    .filter((due) => due.round <= round && !queue.outOfReach.has(reach(difficulty, due.key)))
    .map((due) => due.key);
}

/**
 * The entry with every saved day later than `today` moved to today. A clock that was once set ahead
 * would otherwise hold the question until that day comes. Today then counts as used, so moving the
 * clock back never retires a question.
 */
function withoutFutureDays(entry: MissedQuestion, today: string): MissedQuestion {
  const { missedOn } = entry;
  const settledMiss = missedOn !== null && missedOn > today ? today : missedOn;
  const cleanDays = [...new Set(entry.cleanDays.map((day) => (day > today ? today : day)))];
  return {
    ...entry,
    missedOn: settledMiss,
    cleanDays: cleanDays.filter((day) => settledMiss === null || day > settledMiss),
  };
}

/**
 * The queue and the saved entries after a round that asked `key` on local day `today`
 * (`YYYY-MM-DD`). `clean` is a round with no mistakes and no hints. `unreached` are the wanted
 * questions its difficulty could not ask.
 */
export function reviewAfter(
  queue: ReviewQueue,
  saved: readonly MissedQuestion[],
  asked: {
    readonly key: string;
    readonly round: number;
    readonly clean: boolean;
    readonly difficulty: number;
    readonly unreached: readonly string[];
    readonly today: string;
  },
): { readonly queue: ReviewQueue; readonly missed: readonly MissedQuestion[] } {
  const { key, round, clean, difficulty, unreached, today } = asked;
  const outOfReach = new Set([...queue.outOfReach, ...unreached.map((each) => reach(difficulty, each))]);
  const due = queue.due.filter((entry) => entry.key !== key);
  const others = saved.filter((entry) => entry.key !== key);
  if (!clean) {
    const entry: MissedQuestion = { key, missedOn: today, cleanDays: [] };
    return {
      queue: {
        due: [...due, { key, round: round + REVIEW_GAP }],
        missedThisVisit: new Set(queue.missedThisVisit).add(key),
        outOfReach,
      },
      missed: [...others, entry].slice(-MAX_MISSED),
    };
  }
  const existing = saved.find((entry) => entry.key === key);
  if (existing === undefined || queue.missedThisVisit.has(key)) {
    return {
      queue: { due, missedThisVisit: queue.missedThisVisit, outOfReach },
      missed: saved,
    };
  }
  const settled = withoutFutureDays(existing, today);
  // The day of the miss, and a day already answered cleanly, never count again.
  if (settled.missedOn === today || settled.cleanDays.includes(today)) {
    return {
      queue: { due, missedThisVisit: queue.missedThisVisit, outOfReach },
      missed: saved.map((entry) => (entry.key === key ? settled : entry)),
    };
  }
  const nextCleanDays = [...settled.cleanDays, today];
  if (nextCleanDays.length >= CLEAN_DAYS_TO_RETIRE) {
    return {
      queue: { due, missedThisVisit: queue.missedThisVisit, outOfReach },
      missed: others,
    };
  }
  const updated: MissedQuestion = { ...settled, cleanDays: nextCleanDays };
  return {
    queue: { due, missedThisVisit: queue.missedThisVisit, outOfReach },
    missed: saved.map((entry) => (entry.key === key ? updated : entry)),
  };
}
