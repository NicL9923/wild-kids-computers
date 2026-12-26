import { describe, expect, it } from 'vitest';
import {
  ensureVisibleForBand,
  isActivityVisible,
  nearestServedBand,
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
    expect(isActivityVisible(YOUNG, 'band-3-5', empty)).toBe(true);
    expect(isActivityVisible(MID, 'band-3-5', empty)).toBe(false);
  });

  it('hides an activity in the child band and opens one from another band', () => {
    const visibility = { hiddenActivities: ['young-one'], shownActivities: ['mid-one'] };
    expect(isActivityVisible(YOUNG, 'band-3-5', visibility)).toBe(false);
    expect(isActivityVisible(MID, 'band-3-5', visibility)).toBe(true);
  });

  it('lets hidden win if an id appears in both lists', () => {
    const visibility = { hiddenActivities: ['young-one'], shownActivities: ['young-one'] };
    expect(isActivityVisible(YOUNG, 'band-3-5', visibility)).toBe(false);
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

describe('visibleActivitiesFor and toggleActivityVisibility', () => {
  it('returns visible activities in order, hiding hidden ones and adding shown ones', () => {
    const result = visibleActivitiesFor(ACTIVITIES, 'computer-skills', 'band-3-5', {
      hiddenActivities: ['both-one'],
      shownActivities: ['old-one'],
    });
    expect(result.map((a) => a.id)).toEqual(['young-one', 'old-one']);
  });

  it('refuses to hide the last visible activity in an area', () => {
    const visibility = { hiddenActivities: ['both-one'], shownActivities: [] };
    expect(toggleActivityVisibility(ACTIVITIES, YOUNG, 'band-3-5', visibility, false)).toBeNull();
    // Turning on an activity from another band adds it to shownActivities.
    const opened = toggleActivityVisibility(ACTIVITIES, MID, 'band-3-5', visibility, true);
    expect(opened).toEqual({ hiddenActivities: ['both-one'], shownActivities: ['mid-one'] });
    // Now hiding young-one is allowed because mid-one remains open.
    expect(opened && toggleActivityVisibility(ACTIVITIES, YOUNG, 'band-3-5', opened, false)).toEqual({
      hiddenActivities: ['both-one', 'young-one'],
      shownActivities: ['mid-one'],
    });
  });

  it('clears an activity from hiddenActivities instead of adding a redundant shown entry when in band', () => {
    const visibility = { hiddenActivities: ['young-one'], shownActivities: [] };
    expect(toggleActivityVisibility(ACTIVITIES, YOUNG, 'band-3-5', visibility, true)).toEqual({
      hiddenActivities: [],
      shownActivities: [],
    });
  });

  it('removes an opened cross-band activity from shownActivities when turned off', () => {
    const visibility = { hiddenActivities: [], shownActivities: ['mid-one'] };
    expect(toggleActivityVisibility(ACTIVITIES, MID, 'band-3-5', visibility, false)).toEqual({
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
    expect(visibleActivitiesFor(ACTIVITIES, 'computer-skills', 'band-3-5', result.next).map((a) => a.id)).toEqual([
      'young-one',
    ]);
    expect(visibleActivitiesFor(ACTIVITIES, 'early-learning', 'band-3-5', result.next).map((a) => a.id)).toEqual([
      'split-one',
    ]);
  });

  it('falls back to opening an activity from another band when no activity serves the new band', () => {
    const midOnly = [{ id: 'mid-only', area: 'robot-painter' as const, order: 1, bands: ['band-6-8'] as const }];
    const result = ensureVisibleForBand(midOnly, 'band-3-5', empty);
    expect(result.restored.map((item) => item.id)).toEqual(['mid-only']);
    expect(result.next.shownActivities).toEqual(['mid-only']);
  });
});
