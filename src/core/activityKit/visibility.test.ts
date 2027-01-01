import { describe, expect, it } from 'vitest';
import { BANDS, CORE_BANDS } from '../bands.ts';
import { TOPIC_IDS } from '../curriculum/topicIds.ts';
import type { HiddenModules } from '../storage/schemas.ts';
import { AREAS, isAreaForBand } from './defineActivity.ts';
import { defaultReachBySubject } from './moduleIds.ts';
import { createRandom } from './random.ts';
import {
  canHide,
  isActivityVisible,
  nearestServedBand,
  openPlacesFor,
  resolveActivityVisibility,
  toggleActivityVisibility,
  toggleModuleHidden,
  visibleActivitiesFor,
} from './visibility.ts';

const YOUNG = { id: 'young-one', area: 'computer-skills' as const, order: 1, bands: ['band-3-5'] as const };
const BOTH = { id: 'both-one', area: 'computer-skills' as const, order: 2, bands: ['band-3-5', 'band-6-8'] as const };
const MID = { id: 'mid-one', area: 'computer-skills' as const, order: 3, bands: ['band-6-8'] as const };
const OLD = { id: 'old-one', area: 'computer-skills' as const, order: 4, bands: ['band-9-12'] as const };
const SPLIT = {
  id: 'split-one',
  area: 'early-learning' as const,
  group: 'letters' as const,
  order: 1,
  bands: ['band-3-5', 'band-9-12'] as const,
};
const NUMBERS = {
  id: 'numbers-one',
  area: 'early-learning' as const,
  group: 'numbers' as const,
  order: 2,
  bands: ['band-3-5', 'band-6-8'] as const,
};
const OLDER_NUMBERS = { ...NUMBERS, id: 'numbers-older', order: 5, bands: ['band-6-8'] as const };
const RESTRICTED = {
  id: 'restricted-one',
  area: 'early-learning' as const,
  group: 'our-world' as const,
  order: 3,
  bands: ['band-9-12'] as const,
  restrictedTo: 'band-9-12' as const,
};

const ACTIVITIES = [YOUNG, BOTH, MID, OLD, SPLIT, NUMBERS, RESTRICTED];

const empty = { hiddenActivities: [] as string[], shownActivities: [] as string[] };

describe('the single activity visibility gate (age restriction -> hidden -> band -> shown -> found)', () => {
  it('follows the activity bands by default', () => {
    const resolved = resolveActivityVisibility(ACTIVITIES, 'band-3-5', empty);
    expect(isActivityVisible(YOUNG, resolved)).toBe(true);
    expect(isActivityVisible(MID, resolved)).toBe(false);
    expect(isActivityVisible(RESTRICTED, resolved)).toBe(false);
  });

  it('enforces age restriction ahead of shown, found, and restored', () => {
    for (const band of ['band-3-5', 'band-6-8'] as const) {
      const resolved = resolveActivityVisibility(ACTIVITIES, band, {
        hiddenActivities: [],
        shownActivities: ['restricted-one'],
        foundActivities: ['restricted-one'],
      });
      expect(isActivityVisible(RESTRICTED, resolved)).toBe(false);
      expect(toggleActivityVisibility(ACTIVITIES, RESTRICTED, resolved, true)).toBeNull();
    }
    const older = resolveActivityVisibility(ACTIVITIES, 'band-9-12', empty);
    expect(isActivityVisible(RESTRICTED, older)).toBe(true);
    const teen = resolveActivityVisibility(ACTIVITIES, 'band-13-17', empty);
    expect(isActivityVisible(RESTRICTED, teen)).toBe(true);
  });

  it('lets hidden (direct, place, or group) win over band, shown, found, and restored', () => {
    // Direct hidden wins over shown and found.
    const direct = resolveActivityVisibility(ACTIVITIES, 'band-3-5', {
      hiddenActivities: ['young-one', 'mid-one'],
      shownActivities: ['young-one', 'mid-one'],
      foundActivities: ['mid-one'],
    });
    expect(isActivityVisible(YOUNG, direct)).toBe(false);
    expect(isActivityVisible(MID, direct)).toBe(false);

    // Hidden place hides every game in that area even if shown or found.
    const hiddenPlace = resolveActivityVisibility(ACTIVITIES, 'band-3-5', {
      hiddenActivities: [],
      shownActivities: ['mid-one'],
      foundActivities: ['mid-one'],
      hiddenModules: { places: ['computer-skills'], groups: [], topics: [] },
    });
    expect(visibleActivitiesFor(ACTIVITIES, 'computer-skills', hiddenPlace)).toEqual([]);

    // Hidden group hides every game in that group even if shown or found.
    const hiddenGroup = resolveActivityVisibility(ACTIVITIES, 'band-3-5', {
      hiddenActivities: [],
      shownActivities: ['split-one'],
      hiddenModules: { places: [], groups: ['letters'], topics: [] },
    });
    expect(isActivityVisible(SPLIT, hiddenGroup)).toBe(false);
    expect(isActivityVisible(NUMBERS, hiddenGroup)).toBe(true);
  });

  it('opens found games one band up when subject reach is grow or ahead, and hides them under age', () => {
    const withFound = {
      hiddenActivities: [],
      shownActivities: [],
      foundActivities: ['mid-one', 'old-one'],
    };
    const growing = resolveActivityVisibility(ACTIVITIES, 'band-3-5', withFound);
    expect(isActivityVisible(MID, growing)).toBe(true);
    // Found games never jump two bands up (band-9-12 for band-3-5).
    expect(isActivityVisible(OLD, growing)).toBe(false);

    // Switching computer reach to 'age' hides found games while keeping them saved.
    const ageOnly = resolveActivityVisibility(ACTIVITIES, 'band-3-5', {
      ...withFound,
      reach: { ...defaultReachBySubject(), computer: 'age' },
    });
    expect(isActivityVisible(MID, ageOnly)).toBe(false);
  });

  it('adds a found game to hiddenActivities when a parent turns it off', () => {
    const resolved = resolveActivityVisibility(ACTIVITIES, 'band-3-5', {
      hiddenActivities: [],
      shownActivities: [],
      foundActivities: ['mid-one'],
    });
    expect(isActivityVisible(MID, resolved)).toBe(true);
    const next = toggleActivityVisibility(ACTIVITIES, MID, resolved, false);
    expect(next).toEqual({ hiddenActivities: ['mid-one'], shownActivities: [] });
  });
});

describe('nearestServedBand', () => {
  it('keeps the child band when served', () => {
    expect(nearestServedBand(['band-3-5', 'band-6-8'], 'band-6-8')).toBe('band-6-8');
    expect(nearestServedBand(['band-9-12'], 'band-13-17')).toBe('band-9-12');
  });

  it('picks the closest served band when opened from outside, breaking ties youngest first', () => {
    expect(nearestServedBand(['band-6-8', 'band-9-12'], 'band-3-5')).toBe('band-6-8');
    expect(nearestServedBand(['band-3-5', 'band-6-8'], 'band-9-12')).toBe('band-6-8');
    expect(nearestServedBand(['band-9-12'], 'band-3-5')).toBe('band-9-12');
    expect(nearestServedBand(['band-3-5', 'band-9-12'], 'band-6-8')).toBe('band-3-5');
  });
});

describe('ensureVisibleForBand and toggleActivityVisibility', () => {
  it('restores only right-age, non-hidden games and never reopens something hidden directly, by place, or by group', () => {
    // Hiding only band-3-5 games in computer-skills restores non-hidden mid-one (closest non-hidden band).
    const youngHidden = { hiddenActivities: ['young-one', 'both-one'], shownActivities: [] };
    const resolved = resolveActivityVisibility(ACTIVITIES, 'band-3-5', youngHidden);
    expect(resolved.restoredIds).toEqual(['mid-one']);
    expect(isActivityVisible(YOUNG, resolved)).toBe(false);
    expect(isActivityVisible(BOTH, resolved)).toBe(false);
    expect(isActivityVisible(MID, resolved)).toBe(true);

    // Hiding EVERY game in computer-skills restores NOTHING.
    const allComputerHidden = {
      hiddenActivities: ['young-one', 'both-one', 'mid-one', 'old-one'],
      shownActivities: [],
    };
    const emptyComputer = resolveActivityVisibility(ACTIVITIES, 'band-3-5', allComputerHidden);
    expect(emptyComputer.restoredIds).toEqual([]);
    expect(visibleActivitiesFor(ACTIVITIES, 'computer-skills', emptyComputer)).toEqual([]);

    // Hiding every early-learning group restores NOTHING (not even restricted-one).
    const allGroupsHidden = resolveActivityVisibility(ACTIVITIES, 'band-3-5', {
      hiddenActivities: [],
      shownActivities: [],
      hiddenModules: { places: [], groups: ['letters', 'numbers'], topics: [] },
    });
    expect(visibleActivitiesFor(ACTIVITIES, 'early-learning', allGroupsHidden)).toEqual([]);
    expect(allGroupsHidden.restoredIds).toEqual([]);
  });

  it('refuses to hide the last visible activity in an open area', () => {
    const resolved = resolveActivityVisibility(ACTIVITIES, 'band-3-5', {
      hiddenActivities: ['both-one'],
      shownActivities: [],
    });
    expect(toggleActivityVisibility(ACTIVITIES, YOUNG, resolved, false)).toBeNull();

    const opened = toggleActivityVisibility(ACTIVITIES, MID, resolved, true);
    expect(opened).toEqual({ hiddenActivities: ['both-one'], shownActivities: ['mid-one'] });
    expect(
      opened &&
        toggleActivityVisibility(ACTIVITIES, YOUNG, resolveActivityVisibility(ACTIVITIES, 'band-3-5', opened), false),
    ).toEqual({
      hiddenActivities: ['both-one', 'young-one'],
      shownActivities: ['mid-one'],
    });
  });

  it('never changes the saved state of an untouched game across random switches and band changes', () => {
    const areas = AREAS.filter((area) => isAreaForBand(area, 'band-3-5'));
    const bandCombos = [
      ['band-3-5'],
      ['band-6-8'],
      ['band-9-12'],
      ['band-3-5', 'band-6-8'],
      ['band-6-8', 'band-9-12'],
      ['band-3-5', 'band-6-8', 'band-9-12'],
    ] as const;
    const catalog = areas.flatMap((area, areaIndex) =>
      bandCombos.map((bands, comboIndex) => ({
        id: `${area}-${String(comboIndex)}`,
        area,
        order: areaIndex * 10 + comboIndex,
        bands,
      })),
    );
    for (let seed = 0; seed < 20; seed++) {
      const random = createRandom(seed);
      let saved: { hiddenActivities: string[]; shownActivities: string[] } = {
        hiddenActivities: [],
        shownActivities: [],
      };
      for (let step = 0; step < 50; step++) {
        const band = random.pick(CORE_BANDS);
        const resolved = resolveActivityVisibility(catalog, band, saved);
        for (const area of areas) {
          expect(visibleActivitiesFor(catalog, area, resolved).length).toBeGreaterThanOrEqual(1);
        }
        const target = random.pick(catalog);
        const show = random.next() < 0.5;
        const next = toggleActivityVisibility(catalog, target, resolved, show);
        if (next === null) continue;
        for (const item of catalog) {
          if (item.id === target.id) continue;
          expect(next.hiddenActivities.includes(item.id)).toBe(saved.hiddenActivities.includes(item.id));
          expect(next.shownActivities.includes(item.id)).toBe(saved.shownActivities.includes(item.id));
        }
        saved = next;
      }
    }
  });

  it('lets teens inherit ages 9 to 12 games and never opens life-prep for younger bands', () => {
    const teenGame = { id: 'paycheck', area: 'life-prep' as const, order: 1, bands: ['band-13-17'] as const };
    const all = [...ACTIVITIES, teenGame];

    const teen = resolveActivityVisibility(all, 'band-13-17', empty);
    expect(isActivityVisible(OLD, teen)).toBe(true);
    expect(isActivityVisible(teenGame, teen)).toBe(true);
    expect(isActivityVisible(YOUNG, teen)).toBe(false);

    for (const band of CORE_BANDS) {
      const younger = resolveActivityVisibility(all, band, { hiddenActivities: [], shownActivities: ['paycheck'] });
      expect(isActivityVisible(teenGame, younger)).toBe(false);
      expect(younger.restoredIds).not.toContain('paycheck');
      expect(toggleActivityVisibility(all, teenGame, younger, true)).toBeNull();
    }
    expect(BANDS).toContain('band-13-17');
  });
});

describe('canHide, openPlacesFor, and toggleModuleHidden', () => {
  it('treats paint-studio and field-guide as places alongside activity areas', () => {
    const open = openPlacesFor(ACTIVITIES, 'band-3-5', empty);
    expect(open).toEqual(['paint-studio', 'early-learning', 'computer-skills', 'field-guide']);
  });

  it('refuses to hide the last remaining open place for the child band', () => {
    const hiddenModules: HiddenModules = {
      places: ['early-learning', 'computer-skills', 'toy-desktop', 'robot-painter', 'field-guide'],
      groups: [],
      topics: [],
    };
    const onlyPaintLeft = {
      hiddenActivities: [],
      shownActivities: [],
      hiddenModules,
    };
    expect(
      canHide(
        { kind: 'place', place: 'paint-studio' },
        { allActivities: ACTIVITIES, band: 'band-3-5', settings: onlyPaintLeft },
      ),
    ).toEqual({
      ok: false,
      reason: 'last-place',
    });
    expect(
      toggleModuleHidden(
        { kind: 'place', place: 'paint-studio' },
        { allActivities: ACTIVITIES, band: 'band-3-5', settings: onlyPaintLeft },
        true,
      ),
    ).toBeNull();

    // Unhiding a hidden place is always allowed.
    expect(
      toggleModuleHidden(
        { kind: 'place', place: 'field-guide' },
        { allActivities: ACTIVITIES, band: 'band-3-5', settings: onlyPaintLeft },
        false,
      ),
    ).toEqual({
      places: ['computer-skills', 'early-learning', 'robot-painter', 'toy-desktop'],
      groups: [],
      topics: [],
    });
  });

  it('refuses hiding the last open group, topic, or activity with would-empty-place', () => {
    const oneGroupHidden: HiddenModules = { places: [], groups: ['numbers'], topics: [] };
    const oneGroupLeft = {
      hiddenActivities: [],
      shownActivities: [],
      hiddenModules: oneGroupHidden,
    };
    expect(
      canHide(
        { kind: 'group', group: 'letters' },
        { allActivities: ACTIVITIES, band: 'band-3-5', settings: oneGroupLeft },
      ),
    ).toEqual({ ok: false, reason: 'would-empty-place' });

    // A group whose own games are all hidden one by one holds nothing, so it does not keep the place open.
    const numbersEmptied = { ...empty, hiddenActivities: ['numbers-one'] };
    expect(
      canHide(
        { kind: 'group', group: 'letters' },
        { allActivities: [...ACTIVITIES, OLDER_NUMBERS], band: 'band-3-5', settings: numbersEmptied },
      ),
    ).toEqual({ ok: false, reason: 'would-empty-place' });

    const oneTopicLeft = {
      hiddenActivities: [],
      shownActivities: [],
      hiddenModules: { places: [], groups: [], topics: TOPIC_IDS.slice(1) },
    };
    expect(
      canHide(
        { kind: 'topic', topic: TOPIC_IDS[0] },
        { allActivities: ACTIVITIES, band: 'band-3-5', settings: oneTopicLeft },
      ),
    ).toEqual({ ok: false, reason: 'would-empty-place' });

    expect(
      canHide({ kind: 'place', place: 'life-prep' }, { allActivities: ACTIVITIES, band: 'band-3-5', settings: empty }),
    ).toEqual({ ok: false, reason: 'not-available' });
  });
});
