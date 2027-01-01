import { describe, expect, it } from 'vitest';
import {
  CLEAN_DAYS_TO_RETIRE,
  MAX_MISSED,
  REVIEW_GAP,
  reviewAfter,
  startReview,
  wantedKeys,
  type MissedQuestion,
  type ReviewQueue,
} from './review.ts';

const DIFFICULTY = 3;
const DAY_1 = '2026-12-01';
const DAY_2 = '2026-12-02';
const DAY_3 = '2026-12-03';
const DAY_0 = '2026-11-30';

/** The question to bring back first in a round, or null. */
const wantedKey = (queue: ReviewQueue, round: number, difficulty = DIFFICULTY) =>
  wantedKeys(queue, round, difficulty)[0] ?? null;

const miss = (key: string, missedOn: string | null = DAY_1, cleanDays: readonly string[] = []): MissedQuestion => ({
  key,
  missedOn,
  cleanDays,
});

/** Plays one round: what was asked and whether it was clean. */
function play(
  state: { queue: ReviewQueue; missed: readonly MissedQuestion[] },
  key: string,
  round: number,
  clean: boolean,
  options: { today?: string; unreached?: readonly string[] } = {},
) {
  return reviewAfter(state.queue, state.missed, {
    key,
    round,
    clean,
    difficulty: DIFFICULTY,
    unreached: options.unreached ?? [],
    today: options.today ?? DAY_1,
  });
}

const start = (saved: readonly MissedQuestion[], today?: string) => ({
  queue: startReview(saved, today),
  missed: saved,
});

describe('review of missed questions', () => {
  it('requires clean answers on two different local days to retire', () => {
    expect(CLEAN_DAYS_TO_RETIRE).toBe(2);
  });

  it('asks nothing back when nothing was missed', () => {
    const state = play(start([]), 'b', 0, true);
    expect(state.missed).toEqual([]);
    expect([1, 2, 3, 4, 20].map((round) => wantedKey(state.queue, round))).toEqual([null, null, null, null, null]);
  });

  it('saves a missed question with its miss day and brings it back a few rounds later', () => {
    const state = play(start([]), 'b', 2, false, { today: DAY_1 });
    expect(state.missed).toEqual([miss('b', DAY_1, [])]);
    expect(wantedKey(state.queue, 2 + REVIEW_GAP - 1)).toBeNull();
    expect(wantedKey(state.queue, 2 + REVIEW_GAP)).toBe('b');
  });

  it('keeps a miss on the day it was missed, even in a fresh visit on the same day', () => {
    let state = play(start([]), 'b', 0, false, { today: DAY_1 });
    state = play(state, 'b', REVIEW_GAP, true, { today: DAY_1 });
    expect(state.missed).toEqual([miss('b', DAY_1, [])]);

    // A brand-new visit on the same calendar day still cannot count as a clean day.
    const sameDay = play(start(state.missed, DAY_1), 'b', 1, true, { today: DAY_1 });
    expect(sameDay.missed).toEqual([miss('b', DAY_1, [])]);
  });

  it('retires a missed question only after clean answers on two different later local days', () => {
    const missedOnDay1 = [miss('b', DAY_1, [])];
    const afterDay2 = play(start(missedOnDay1, DAY_2), 'b', 1, true, { today: DAY_2 });
    expect(afterDay2.missed).toEqual([miss('b', DAY_1, [DAY_2])]);

    // A second clean answer on DAY_2 does not retire it.
    const againDay2 = play(start(afterDay2.missed), 'b', 1, true, { today: DAY_2 });
    expect(againDay2.missed).toEqual([miss('b', DAY_1, [DAY_2])]);

    // startReview with today = DAY_2 does not re-ask a question already answered cleanly today.
    expect(wantedKey(startReview(afterDay2.missed, DAY_2), 1)).toBeNull();
    expect(wantedKey(startReview(afterDay2.missed, DAY_3), 1)).toBe('b');

    // A clean answer on DAY_3 retires it.
    const afterDay3 = play(start(afterDay2.missed, DAY_3), 'b', 1, true, { today: DAY_3 });
    expect(afterDay3.missed).toEqual([]);
  });

  it('never retires a question when the clock moves backward', () => {
    // Clock moves before the miss day.
    const beforeMiss = play(start([miss('b', DAY_2, [])]), 'b', 1, true, { today: DAY_1 });
    expect(beforeMiss.missed).toEqual([miss('b', DAY_1, [])]);

    // Clock moves before the first clean day after one clean answer.
    const oneClean = [miss('b', DAY_1, [DAY_3])];
    const movedBack = play(start(oneClean), 'b', 1, true, { today: DAY_2 });
    expect(movedBack.missed).toEqual([miss('b', DAY_1, [DAY_2])]);

    // Even before DAY_1 never retires it.
    const farBack = play(start(oneClean), 'b', 1, true, { today: DAY_0 });
    expect(farBack.missed).toEqual([miss('b', DAY_0, [])]);
  });

  it('still retires a question missed while the clock was set years ahead', () => {
    let state = start([miss('b', '2099-01-01', [])], DAY_0);
    state = play(start(state.missed, DAY_0), 'b', 1, true, { today: DAY_0 });
    expect(state.missed).toEqual([miss('b', DAY_0, [])]);
    state = play(start(state.missed, DAY_1), 'b', 1, true, { today: DAY_1 });
    expect(state.missed).toEqual([miss('b', DAY_0, [DAY_1])]);
    state = play(start(state.missed, DAY_2), 'b', 1, true, { today: DAY_2 });
    expect(state.missed).toEqual([]);
  });

  it('keeps old migrated misses with an unknown miss day and retires them after two increasing local days', () => {
    const migrated = [miss('legacy', null, [])];
    const day1 = play(start(migrated, DAY_1), 'legacy', 1, true, { today: DAY_1 });
    expect(day1.missed).toEqual([miss('legacy', null, [DAY_1])]);

    // Backward clock on migrated miss never retires it.
    const back = play(start(day1.missed), 'legacy', 1, true, { today: DAY_0 });
    expect(back.missed).toEqual([miss('legacy', null, [DAY_0])]);

    // Same day never retires it.
    const same = play(start(day1.missed), 'legacy', 1, true, { today: DAY_1 });
    expect(same.missed).toEqual([miss('legacy', null, [DAY_1])]);

    // Next distinct later day retires it.
    const day2 = play(start(day1.missed, DAY_2), 'legacy', 1, true, { today: DAY_2 });
    expect(day2.missed).toEqual([]);
  });

  it('brings saved questions back early in the next visit, one at a time', () => {
    const state = start([miss('b', DAY_1), miss('d', DAY_1)], DAY_2);
    expect(wantedKey(state.queue, 0)).toBeNull();
    expect(wantedKey(state.queue, 1)).toBe('b');
    const after = play(state, 'b', 1, true, { today: DAY_2 });
    expect(wantedKey(after.queue, 2)).toBeNull();
    expect(wantedKey(after.queue, 1 + REVIEW_GAP)).toBe('d');
  });

  it('resets clean days and queues a question again when it is missed again', () => {
    const state = play(start([miss('b', DAY_1, [DAY_2])], DAY_3), 'b', 1, false, { today: DAY_3 });
    expect(state.missed).toEqual([miss('b', DAY_3, [])]);
    expect(wantedKey(state.queue, 1)).toBeNull();
    expect(wantedKey(state.queue, 1 + REVIEW_GAP)).toBe('b');
  });

  it('waits with a question this difficulty cannot ask, and brings it back at another', () => {
    const state = play(start([miss('b', DAY_1)]), 'c', 1, true, { today: DAY_2, unreached: ['b'] });
    expect(wantedKey(state.queue, 2)).toBeNull();
    expect(wantedKey(state.queue, 2, DIFFICULTY - 1)).toBe('b');
    expect(state.missed).toEqual([miss('b', DAY_1)]);
    const later = play(play(state, 'd', 2, false, { today: DAY_2 }), 'e', 3, true, { today: DAY_2 });
    expect(wantedKeys(later.queue, 100, DIFFICULTY)).toEqual(['d']);
  });

  it('keeps only the newest misses', () => {
    let state = start([]);
    for (let round = 0; round < MAX_MISSED + 3; round += 1) {
      state = play(state, `k${String(round)}`, round, false, { today: DAY_1 });
    }
    expect(state.missed).toHaveLength(MAX_MISSED);
    expect(state.missed[0]?.key).toBe('k3');
    expect(state.missed.at(-1)?.key).toBe(`k${String(MAX_MISSED + 2)}`);
  });
});
