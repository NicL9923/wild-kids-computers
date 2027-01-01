/**
 * Pure state machine for "Find every way": the child discovers every valid solution (such as all
 * pairs that make 10 or all shapes with four sides) and decides when they are done. Checking when
 * something is still missing gives a gentle hint for one missed way, never a count of how many
 * remain. Checking again while still missing that same way lights it up so the child can finish.
 */

export interface FindEveryWayState {
  readonly expectedIds: readonly string[];
  readonly foundIds: readonly string[];
  /** One missed way offered as a gentle hint after the child checks early. */
  readonly hintedId: string | null;
  /** Lit up after a second check while still missing the same way. */
  readonly revealedId: string | null;
  readonly missedChecksOnSame: number;
  readonly completed: boolean;
}

export type TryWayResult =
  | { readonly state: FindEveryWayState; readonly result: 'found' }
  | { readonly state: FindEveryWayState; readonly result: 'already-found' }
  | { readonly state: FindEveryWayState; readonly result: 'not-valid' }
  | { readonly state: FindEveryWayState; readonly result: 'already-complete' };

export type CheckDoneResult =
  | { readonly state: FindEveryWayState; readonly result: 'complete' }
  | { readonly state: FindEveryWayState; readonly result: 'hint'; readonly missingId: string }
  | { readonly state: FindEveryWayState; readonly result: 'reveal'; readonly missingId: string };

/** Starts a Find every way round for a non-empty list of unique expected solution ids. */
export function createFindEveryWayState(expectedIds: readonly string[]): FindEveryWayState {
  if (expectedIds.length === 0) {
    throw new RangeError('Find every way needs at least one expected way.');
  }
  if (new Set(expectedIds).size !== expectedIds.length) {
    throw new RangeError('Find every way expected ids must be unique.');
  }
  return {
    expectedIds: [...expectedIds],
    foundIds: [],
    hintedId: null,
    revealedId: null,
    missedChecksOnSame: 0,
    completed: false,
  };
}

/**
 * Records a candidate solution the child chose. Does not auto-complete when the last way is
 * found: the child decides when they are done and presses "I found them all".
 */
export function tryWay(state: FindEveryWayState, candidateId: string): TryWayResult {
  if (state.completed) return { state, result: 'already-complete' };
  if (state.foundIds.includes(candidateId)) return { state, result: 'already-found' };
  if (!state.expectedIds.includes(candidateId)) return { state, result: 'not-valid' };

  const foundIds = [...state.foundIds, candidateId];
  const clearedHint = state.hintedId === candidateId;
  return {
    result: 'found',
    state: {
      ...state,
      foundIds,
      hintedId: clearedHint ? null : state.hintedId,
      revealedId: clearedHint || state.revealedId === candidateId ? null : state.revealedId,
      missedChecksOnSame: clearedHint ? 0 : state.missedChecksOnSame,
    },
  };
}

/**
 * Evaluates the child's "I found them all" check. Completes when every expected way is found;
 * otherwise offers one gentle hint (never a remaining count) and reveals that way on a second
 * check while it is still missing.
 */
export function checkDone(state: FindEveryWayState): CheckDoneResult {
  if (state.completed) return { state, result: 'complete' };
  const missingId = state.expectedIds.find((id) => !state.foundIds.includes(id));
  if (missingId === undefined) {
    return {
      result: 'complete',
      state: {
        ...state,
        hintedId: null,
        revealedId: null,
        missedChecksOnSame: 0,
        completed: true,
      },
    };
  }
  if (state.hintedId === missingId) {
    const missedChecksOnSame = state.missedChecksOnSame + 1;
    return {
      result: 'reveal',
      missingId,
      state: {
        ...state,
        hintedId: missingId,
        revealedId: missingId,
        missedChecksOnSame,
      },
    };
  }
  return {
    result: 'hint',
    missingId,
    state: {
      ...state,
      hintedId: missingId,
      revealedId: null,
      missedChecksOnSame: 1,
    },
  };
}

/** Canonical key for an unordered pair of whole numbers, so 3 + 7 and 7 + 3 count as one way. */
export function canonicalPairKey(a: number, b: number): string {
  const low = Math.min(a, b);
  const high = Math.max(a, b);
  return `${String(low)}+${String(high)}`;
}
