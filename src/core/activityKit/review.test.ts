import { describe, expect, it } from 'vitest';
import { MAX_MISSED, REVIEW_GAP, reviewAfter, startReview, wantedKey, type ReviewQueue } from './review.ts';

/** Plays one round: what was asked and whether it was clean. */
function play(state: { queue: ReviewQueue; missed: readonly string[] }, key: string, round: number, clean: boolean) {
  return reviewAfter(state.queue, state.missed, { key, round, clean });
}

const start = (saved: readonly string[]) => ({ queue: startReview(saved), missed: saved });

describe('review of missed questions', () => {
  it('asks nothing back when nothing was missed', () => {
    const state = play(start([]), 'b', 0, true);
    expect(state.missed).toEqual([]);
    expect([1, 2, 3, 4, 20].map((round) => wantedKey(state.queue, round))).toEqual([null, null, null, null, null]);
  });

  it('saves a missed question and brings it back a few rounds later', () => {
    const state = play(start([]), 'b', 2, false);
    expect(state.missed).toEqual(['b']);
    expect(wantedKey(state.queue, 2 + REVIEW_GAP - 1)).toBeNull();
    expect(wantedKey(state.queue, 2 + REVIEW_GAP)).toBe('b');
  });

  it('keeps it for the next visit even when it is right later in this one', () => {
    let state = play(start([]), 'b', 0, false);
    state = play(state, 'b', REVIEW_GAP, true);
    expect(wantedKey(state.queue, 100)).toBeNull();
    expect(state.missed).toEqual(['b']);
  });

  it('brings saved questions back early in the next visit, one at a time', () => {
    const state = start(['b', 'd']);
    expect(wantedKey(state.queue, 0)).toBeNull();
    expect(wantedKey(state.queue, 1)).toBe('b');
    const after = play(state, 'b', 1, true);
    expect(wantedKey(after.queue, 2)).toBeNull();
    expect(wantedKey(after.queue, 1 + REVIEW_GAP)).toBe('d');
  });

  it('forgets a question answered cleanly in a visit where it was not missed', () => {
    expect(play(start(['b', 'd']), 'b', 1, true).missed).toEqual(['d']);
  });

  it('queues a question again when it is missed again', () => {
    const state = play(start(['b']), 'b', 1, false);
    expect(state.missed).toEqual(['b']);
    expect(wantedKey(state.queue, 1)).toBeNull();
    expect(wantedKey(state.queue, 1 + REVIEW_GAP)).toBe('b');
  });

  it('keeps only the newest misses', () => {
    let state = start([]);
    for (let round = 0; round < MAX_MISSED + 3; round += 1) state = play(state, `k${String(round)}`, round, false);
    expect(state.missed).toHaveLength(MAX_MISSED);
    expect(state.missed[0]).toBe('k3');
    expect(state.missed.at(-1)).toBe(`k${String(MAX_MISSED + 2)}`);
  });
});
