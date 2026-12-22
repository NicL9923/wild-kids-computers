/** The session's clocks. Tests pass a pinned one. */
export interface SessionClock {
  /** Wall time in milliseconds since the epoch. Practice days and round times use it. */
  now(): number;
  /** Milliseconds from an arbitrary start that never jumps back. Play time uses it. */
  monotonic(): number;
}

const MS_PER_MINUTE = 60_000;

/**
 * Whether the parent's session length is used up. Null means no limit, the default. The limit is
 * reached at exactly the set length, so a 20 minute limit ends a session at 20:00, not 20:01.
 */
export function isSessionLimitReached(playedMs: number, limitMinutes: number | null): boolean {
  return limitMinutes !== null && playedMs >= limitMinutes * MS_PER_MINUTE;
}

/** How long after the last input a child still counts as playing, such as while watching. */
const IDLE_AFTER_MS = 2 * MS_PER_MINUTE;

/**
 * Tells play from idle time, on the monotonic clock. Time counts from one input to the next, or
 * up to now, but not once IDLE_AFTER_MS has passed without input, so a sleeping computer or an
 * app left open adds nothing. Each millisecond is handed out once.
 */
export interface PlayMeter {
  /** The child did something. Returns the play since the last hand-out. */
  input(now: number): number;
  /** Returns the play since the last hand-out without counting this as input. */
  upTo(now: number): number;
  /** The child left. Returns the last of the play; nothing counts until the next input. */
  stop(now: number): number;
}

export function createPlayMeter(): PlayMeter {
  let lastInput: number | null = null;
  let counted = 0;
  const upTo = (now: number): number => {
    if (lastInput === null || now - lastInput > IDLE_AFTER_MS) return 0;
    const ms = Math.floor(now - counted);
    counted += ms;
    return ms;
  };
  return {
    input(now) {
      const ms = upTo(now);
      // After a quiet spell the count starts again from here.
      if (lastInput === null || now - lastInput > IDLE_AFTER_MS) counted = now;
      lastInput = now;
      return ms;
    },
    upTo,
    stop(now) {
      const ms = upTo(now);
      lastInput = null;
      return ms;
    },
  };
}
