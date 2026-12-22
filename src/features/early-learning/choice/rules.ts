/**
 * The rules every round with tries shares, so no activity counts them its own way.
 */

/** Wrong tries before the app helps: the answer stands out and the kit counts a hint. */
export const TRIES_BEFORE_HINT = 2;

/** The wait after the right answer, so the child hears it land before the next round. */
export const ANSWER_PAUSE_MS = 1400;

/**
 * Wrong picks before the answer is shown: TRIES_BEFORE_HINT, or fewer when only the answer would
 * be left.
 */
export function triesBeforeHint(choices: number): number {
  return Math.min(TRIES_BEFORE_HINT, choices - 1);
}
