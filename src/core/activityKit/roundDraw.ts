import { roundSeed } from './random.ts';

/** How many seeds a round tries for a question unlike the last one. */
const FRESH_ATTEMPTS = 32;
/**
 * How many seeds it tries to bring missed questions back, in one pass for all of them. The largest
 * level asks under a thousand questions, so one it can ask is nearly always found.
 */
export const WANTED_ATTEMPTS = 4000;

/** What a level asks: the activity's `questionKey`, or the whole level when it names none. */
export function questionOf<L>(activity: { questionKey?(level: L): string }, level: L): string {
  return activity.questionKey?.(level) ?? JSON.stringify(level);
}

export interface RoundDraw<L> {
  readonly level: L;
  /** What the round asks, as the activity names it. */
  readonly key: string;
  /** The wanted questions that were searched for and not found, ahead of any that was. */
  readonly unreached: readonly string[];
}

export interface RoundDrawOptions<L> {
  readonly sessionSeed: number;
  readonly round: number;
  readonly generate: (seed: number) => L;
  readonly keyOf: (level: L) => string;
  /** The key of the round just played, which this round must not repeat. */
  readonly previous: string | null;
  /** Missed questions to bring back, most wanted first. The first this level can ask is asked. */
  readonly wanted?: readonly string[];
}

/**
 * The level of one round. The first seed it tries is the round's own, so a round that repeats
 * nothing and brings nothing back is the same level the seed alone gives. Pure.
 */
export function drawRound<L>(options: RoundDrawOptions<L>): RoundDraw<L> {
  const { generate, keyOf, previous } = options;
  const wanted = (options.wanted ?? []).filter((key) => key !== previous);
  const base = roundSeed(options.sessionSeed, options.round);
  const draw = (attempt: number) => {
    const level = generate(attempt === 0 ? base : roundSeed(base, attempt));
    return { level, key: keyOf(level) };
  };
  let best: { readonly drawn: ReturnType<typeof draw>; readonly rank: number } | null = null;
  for (let attempt = 0; wanted.length > 0 && attempt < WANTED_ATTEMPTS && best?.rank !== 0; attempt += 1) {
    const drawn = draw(attempt);
    const rank = wanted.indexOf(drawn.key);
    if (rank !== -1 && (best === null || rank < best.rank)) best = { drawn, rank };
  }
  if (best !== null) return { ...best.drawn, unreached: wanted.slice(0, best.rank) };
  let found = draw(0);
  for (let attempt = 1; attempt < FRESH_ATTEMPTS && found.key === previous; attempt += 1) found = draw(attempt);
  return { ...found, unreached: wanted };
}
