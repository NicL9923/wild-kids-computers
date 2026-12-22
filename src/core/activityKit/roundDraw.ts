import { roundSeed } from './random.ts';

/** How many seeds a round tries for a question unlike the last one. */
const FRESH_ATTEMPTS = 32;
/** How many seeds it tries to bring one missed question back. Items number in the hundreds. */
const WANTED_ATTEMPTS = 400;

/** What a level asks: the activity's `questionKey`, or the whole level when it names none. */
export function questionOf<L>(activity: { questionKey?(level: L): string }, level: L): string {
  return activity.questionKey?.(level) ?? JSON.stringify(level);
}

export interface RoundDraw<L> {
  readonly level: L;
  /** What the round asks, as the activity names it. */
  readonly key: string;
}

export interface RoundDrawOptions<L> {
  readonly sessionSeed: number;
  readonly round: number;
  readonly generate: (seed: number) => L;
  readonly keyOf: (level: L) => string;
  /** The key of the round just played, which this round must not repeat. */
  readonly previous: string | null;
  /** A missed question to bring back, when this level can ask it. */
  readonly wanted?: string | null;
}

/**
 * The level of one round. The first seed it tries is the round's own, so a round that repeats
 * nothing and brings nothing back is the same level the seed alone gives. Pure.
 */
export function drawRound<L>(options: RoundDrawOptions<L>): RoundDraw<L> {
  const { generate, keyOf, previous, wanted } = options;
  const base = roundSeed(options.sessionSeed, options.round);
  const draw = (attempt: number): RoundDraw<L> => {
    const level = generate(attempt === 0 ? base : roundSeed(base, attempt));
    return { level, key: keyOf(level) };
  };
  if (wanted !== undefined && wanted !== null && wanted !== previous) {
    for (let attempt = 0; attempt < WANTED_ATTEMPTS; attempt += 1) {
      const found = draw(attempt);
      if (found.key === wanted) return found;
    }
  }
  let found = draw(0);
  for (let attempt = 1; attempt < FRESH_ATTEMPTS && found.key === previous; attempt += 1) found = draw(attempt);
  return found;
}
