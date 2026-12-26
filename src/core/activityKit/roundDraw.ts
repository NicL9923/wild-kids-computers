import { roundSeed } from './random.ts';

/** How many seeds a round tries for a question not asked yet in this session. */
export const FRESH_ATTEMPTS = 256;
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
  /** Questions already asked in this session, oldest first; the last is the one just played. */
  readonly asked: readonly string[];
  /** Missed questions to bring back, most wanted first. The first this level can ask is asked. */
  readonly wanted?: readonly string[];
  /** Optional rule rejecting a level straight after the previous round. */
  readonly canFollow?: (level: L) => boolean;
}

/**
 * The level of one round. The first seed it tries is the round's own, so a round that repeats
 * nothing and brings nothing back is the same level the seed alone gives. It avoids every question
 * already asked in the session, falling back to the least recently asked one when a level runs
 * out. Review questions may come back even if asked earlier, just never twice in a row. Pure.
 */
export function drawRound<L>(options: RoundDrawOptions<L>): RoundDraw<L> {
  const { generate, keyOf, asked, canFollow } = options;
  const previous = asked.at(-1);
  const wanted = (options.wanted ?? []).filter((key) => key !== previous);
  const base = roundSeed(options.sessionSeed, options.round);
  const draw = (attempt: number) => {
    const level = generate(attempt === 0 ? base : roundSeed(base, attempt));
    return { level, key: keyOf(level) };
  };
  let best: { readonly drawn: ReturnType<typeof draw>; readonly rank: number } | null = null;
  for (let attempt = 0; wanted.length > 0 && attempt < WANTED_ATTEMPTS && best?.rank !== 0; attempt += 1) {
    const drawn = draw(attempt);
    if (canFollow !== undefined && !canFollow(drawn.level)) continue;
    const rank = wanted.indexOf(drawn.key);
    if (rank !== -1 && (best === null || rank < best.rank)) best = { drawn, rank };
  }
  if (best !== null) return { ...best.drawn, unreached: wanted.slice(0, best.rank) };
  const lastSeen = new Map<string, number>();
  for (const [index, key] of asked.entries()) lastSeen.set(key, index);
  let leastRecent: { readonly drawn: ReturnType<typeof draw>; readonly seenAt: number } | null = null;
  let firstAllowed: ReturnType<typeof draw> | null = null;
  for (let attempt = 0; attempt < FRESH_ATTEMPTS; attempt += 1) {
    const drawn = draw(attempt);
    if (canFollow !== undefined && !canFollow(drawn.level)) continue;
    firstAllowed ??= drawn;
    const seenAt = lastSeen.get(drawn.key);
    if (seenAt === undefined) return { ...drawn, unreached: wanted };
    if (leastRecent === null || seenAt < leastRecent.seenAt) leastRecent = { drawn, seenAt };
  }
  // Fall back to the least recently asked allowed draw, or attempt 0 when every draw was rejected.
  return { ...(leastRecent?.drawn ?? firstAllowed ?? draw(0)), unreached: wanted };
}
