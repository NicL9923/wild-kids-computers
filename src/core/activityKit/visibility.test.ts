import { describe, expect, it } from 'vitest';
import {
  ensureVisibleForBand,
  isActivityVisible,
  nearestServedBand,
  resolveActivityVisibility,
  toggleActivityVisibility,
  visibleActivitiesFor,
} from './visibility.ts';

const YOUNG = { id: 'young-one', area: 'computer-skills' as const, order: 1, bands: ['band-3-5'] as const };
const BOTH = { id: 'both-one', area: 'computer-skills' as const, order: 2, bands: ['band-3-5', 'band-6-8'] as const };
const MID = { id: 'mid-one', area: 'computer-skills' as const, order: 3, bands: ['band-6-8'] as const };
const OLD = { id: 'old-one', area: 'computer-skills' as const, order: 4, bands: ['band-9-12'] as const };
const SPLIT = { id: 'split-one', area: 'early-learning' as const, order: 1, bands: ['band-3-5', 'band-9-12'] as const };

const ACTIVITIES = [YOUNG, BOTH, MID, OLD, SPLIT];

const empty = { hiddenActivities: [], shownActivities: [] };

describe('isActivityVisible', () => {
  it('follows the activity bands by default', () => {
    const resolved = resolveActivityVisibility(ACTIVITIES, 'band-3-5', empty);
    expect(isActivityVisible(YOUNG, resolved)).toBe(true);
    expect(isActivityVisible(MID, resolved)).toBe(false);
  });

  it('hides an activity in the child band and opens one from another band', () => {
    const resolved = resolveActivityVisibility(ACTIVITIES, 'band-3-5', {
      hiddenActivities: ['young-one'],
      shownActivities: ['mid-one'],
    });
    expect(isActivityVisible(YOUNG, resolved)).toBe(false);
    expect(isActivityVisible(MID, resolved)).toBe(true);
  });

  it('lets hidden win if an id appears in both lists', () => {
    const resolved = resolveActivityVisibility(ACTIVITIES, 'band-3-5', {
      hiddenActivities: ['young-one'],
      shownActivities: ['young-one'],
    });
    expect(isActivityVisible(YOUNG, resolved)).toBe(false);
  });
});

describe('nearestServedBand', () => {
  it('keeps the child band when served', () => {
    expect(nearestServedBand(['band-3-5', 'band-6-8'], 'band-6-8')).toBe('band-6-8');
  });

  it('picks the closest served band when opened from outside', () => {
    expect(nearestServedBand(['band-6-8', 'band-9-12'], 'band-3-5')).toBe('band-6-8');
    expect(nearestServedBand(['band-3-5', 'band-6-8'], 'band-9-12')).toBe('band-6-8');
    expect(nearestServedBand(['band-9-12'], 'band-3-5')).toBe('band-9-12');
  });

  it('breaks a tie in favor of the youngest band', () => {
    expect(nearestServedBand(['band-3-5', 'band-9-12'], 'band-6-8')).toBe('band-3-5');
  });
});

describe('resolveActivityVisibility, visibleActivitiesFor, and toggleActivityVisibility', () => {
  it('returns visible activities in order, hiding hidden ones and adding shown ones', () => {
    const resolved = resolveActivityVisibility(ACTIVITIES, 'band-3-5', {
      hiddenActivities: ['both-one'],
      shownActivities: ['old-one'],
    });
    const result = visibleActivitiesFor(ACTIVITIES, 'computer-skills', resolved);
    expect(result.map((a) => a.id)).toEqual(['young-one', 'old-one']);
  });

  it('reopens one game per empty area on read without changing the saved lists', () => {
    const saved = { hiddenActivities: ['young-one', 'both-one', 'split-one'], shownActivities: [] };
    const youngResolved = resolveActivityVisibility(ACTIVITIES, 'band-3-5', saved);
    expect(youngResolved.restoredIds).toEqual(['young-one', 'split-one']);
    expect(visibleActivitiesFor(ACTIVITIES, 'computer-skills', youngResolved).map((a) => a.id)).toEqual(['young-one']);
    expect(visibleActivitiesFor(ACTIVITIES, 'early-learning', youngResolved).map((a) => a.id)).toEqual(['split-one']);
    expect(saved.hiddenActivities).toEqual(['young-one', 'both-one', 'split-one']);

    // Switching back to 6-8 keeps the parent's saved choices intact: computer-skills needs no
    // reopened game (mid-one serves 6-8), while early-learning still has only split-one.
    const midResolved = resolveActivityVisibility(ACTIVITIES, 'band-6-8', saved);
    expect(midResolved.restoredIds).toEqual(['split-one']);
    expect(isActivityVisible(YOUNG, midResolved)).toBe(false);
    expect(isActivityVisible(BOTH, midResolved)).toBe(false);
    expect(isActivityVisible(MID, midResolved)).toBe(true);
    expect(isActivityVisible(SPLIT, midResolved)).toBe(true);
  });

  it('refuses to hide the last visible activity in an area, including a reopened one', () => {
    const resolved = resolveActivityVisibility(ACTIVITIES, 'band-3-5', {
      hiddenActivities: ['both-one'],
      shownActivities: [],
    });
    expect(toggleActivityVisibility(ACTIVITIES, YOUNG, resolved, false)).toBeNull();

    // Turning on an activity from another band adds it to shownActivities.
    const opened = toggleActivityVisibility(ACTIVITIES, MID, resolved, true);
    expect(opened).toEqual({ hiddenActivities: ['both-one'], shownActivities: ['mid-one'] });
    // Now hiding young-one is allowed because mid-one remains open.
    expect(
      opened &&
        toggleActivityVisibility(ACTIVITIES, YOUNG, resolveActivityVisibility(ACTIVITIES, 'band-3-5', opened), false),
    ).toEqual({
      hiddenActivities: ['both-one', 'young-one'],
      shownActivities: ['mid-one'],
    });

    // When all games in an area are saved hidden, the reopened game cannot be turned off.
    const allHidden = resolveActivityVisibility(ACTIVITIES, 'band-3-5', {
      hiddenActivities: ['young-one', 'both-one', 'split-one'],
      shownActivities: [],
    });
    expect(toggleActivityVisibility(ACTIVITIES, YOUNG, allHidden, false)).toBeNull();
  });

  it('keeps a reopened game on when turning on another game in the same area, without altering other areas', () => {
    const allHidden = resolveActivityVisibility(ACTIVITIES, 'band-3-5', {
      hiddenActivities: ['young-one', 'both-one', 'split-one'],
      shownActivities: [],
    });

    // Turning on both-one in computer-skills keeps young-one open and leaves early-learning saved hidden.
    expect(toggleActivityVisibility(ACTIVITIES, BOTH, allHidden, true)).toEqual({
      hiddenActivities: ['split-one'],
      shownActivities: [],
    });

    // Turning on old-one in computer-skills also keeps young-one open and leaves early-learning untouched.
    expect(toggleActivityVisibility(ACTIVITIES, OLD, allHidden, true)).toEqual({
      hiddenActivities: ['both-one', 'split-one'],
      shownActivities: ['old-one'],
    });

    // Turning on a game in a cross-band-restored area keeps the restored cross-band game on.
    const otherArea = { id: 'other-one', area: 'robot-painter' as const, order: 1, bands: ['band-6-8'] as const };
    const secondOther = { id: 'other-two', area: 'robot-painter' as const, order: 2, bands: ['band-6-8'] as const };
    const crossBand = resolveActivityVisibility([otherArea, secondOther], 'band-3-5', empty);
    expect(crossBand.restoredIds).toEqual(['other-one']);
    expect(toggleActivityVisibility([otherArea, secondOther], secondOther, crossBand, true)).toEqual({
      hiddenActivities: [],
      shownActivities: ['other-one', 'other-two'],
    });
  });

  it('clears an activity from hiddenActivities instead of adding a redundant shown entry when in band', () => {
    const resolved = resolveActivityVisibility(ACTIVITIES, 'band-3-5', {
      hiddenActivities: ['young-one'],
      shownActivities: [],
    });
    expect(toggleActivityVisibility(ACTIVITIES, YOUNG, resolved, true)).toEqual({
      hiddenActivities: [],
      shownActivities: [],
    });
  });

  it('removes an opened cross-band activity from shownActivities when turned off', () => {
    const resolved = resolveActivityVisibility(ACTIVITIES, 'band-3-5', {
      hiddenActivities: [],
      shownActivities: ['mid-one'],
    });
    expect(toggleActivityVisibility(ACTIVITIES, MID, resolved, false)).toEqual({
      hiddenActivities: [],
      shownActivities: [],
    });
  });

  it('restores an in-band activity when changing age would leave an area empty', () => {
    const result = ensureVisibleForBand(ACTIVITIES, 'band-3-5', {
      hiddenActivities: ['young-one', 'both-one', 'split-one'],
      shownActivities: [],
    });
    expect(result.restored.map((item) => item.id)).toEqual(['young-one', 'split-one']);
    expect(result.next.hiddenActivities).toEqual(['both-one']);
    const resolved = resolveActivityVisibility(ACTIVITIES, 'band-3-5', result.next);
    expect(visibleActivitiesFor(ACTIVITIES, 'computer-skills', resolved).map((a) => a.id)).toEqual(['young-one']);
    expect(visibleActivitiesFor(ACTIVITIES, 'early-learning', resolved).map((a) => a.id)).toEqual(['split-one']);
  });

  it('falls back to opening an activity from another band when no activity serves the new band', () => {
    const midOnly = [{ id: 'mid-only', area: 'robot-painter' as const, order: 1, bands: ['band-6-8'] as const }];
    const result = ensureVisibleForBand(midOnly, 'band-3-5', empty);
    expect(result.restored.map((item) => item.id)).toEqual(['mid-only']);
    expect(result.next.shownActivities).toEqual(['mid-only']);
  });
});
