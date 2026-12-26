import { BANDS, type Band } from '../bands.ts';
import type { Settings } from '../storage/schemas.ts';
import type { ActivityDefinition, AreaId } from './defineActivity.ts';

/** Per-child overrides for showing or hiding single activities. */
export type ActivityVisibility = Pick<Settings, 'hiddenActivities' | 'shownActivities'>;

const RESOLVED_VISIBILITY: unique symbol = Symbol('ResolvedActivityVisibility');
const RESOLVED_SAVED: unique symbol = Symbol('ResolvedVisibilitySaved');

/**
 * Visibility lists after keeping at least one open game in every area for `band`.
 * Only `resolveActivityVisibility` creates this type, so no reader can skip the rule.
 */
export interface ResolvedVisibility extends ActivityVisibility {
  readonly [RESOLVED_VISIBILITY]: true;
  readonly [RESOLVED_SAVED]: ActivityVisibility;
  readonly band: Band;
  readonly restoredIds: readonly string[];
}

function isVisibleRaw(
  definition: Pick<ActivityDefinition, 'id' | 'bands'>,
  band: Band,
  visibility: ActivityVisibility,
): boolean {
  if (visibility.hiddenActivities.includes(definition.id)) return false;
  if (definition.bands.includes(band)) return true;
  return visibility.shownActivities.includes(definition.id);
}

function visibleRawFor<T extends Pick<ActivityDefinition, 'id' | 'area' | 'order' | 'bands'>>(
  all: readonly T[],
  area: AreaId,
  band: Band,
  visibility: ActivityVisibility,
): T[] {
  return all
    .filter((definition) => definition.area === area && isVisibleRaw(definition, band, visibility))
    .toSorted((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

/**
 * Resolves what is open to a child in `band` under saved `visibility`, reopening one game in any
 * area that would otherwise be empty. The result is computed on read and never written back.
 */
export function resolveActivityVisibility(
  all: readonly Pick<ActivityDefinition, 'id' | 'area' | 'order' | 'bands'>[],
  band: Band,
  visibility: ActivityVisibility,
): ResolvedVisibility {
  const { next, restored } = ensureVisibleForBand(all, band, visibility);
  return {
    [RESOLVED_VISIBILITY]: true,
    [RESOLVED_SAVED]: {
      hiddenActivities: visibility.hiddenActivities,
      shownActivities: visibility.shownActivities,
    },
    band,
    hiddenActivities: next.hiddenActivities,
    shownActivities: next.shownActivities,
    restoredIds: restored.map((item) => item.id),
  };
}

/**
 * True when an activity is open under a resolved visibility.
 * `hiddenActivities` always wins if an id somehow appears in both lists.
 */
export function isActivityVisible(
  definition: Pick<ActivityDefinition, 'id' | 'bands'>,
  visibility: ResolvedVisibility,
): boolean {
  return isVisibleRaw(definition, visibility.band, visibility);
}

/**
 * The band used for level content when an activity runs. If the activity serves the child's own
 * band, returns that band. Otherwise returns the nearest band it serves; on a tie, the youngest
 * band wins.
 */
export function nearestServedBand(served: readonly Band[], childBand: Band): Band {
  if (served.includes(childBand)) return childBand;
  const target = BANDS.indexOf(childBand);
  let best = served[0] ?? childBand;
  let bestDistance = Math.abs(BANDS.indexOf(best) - target);
  for (const candidate of served.slice(1)) {
    const distance = Math.abs(BANDS.indexOf(candidate) - target);
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}

/** The activities of one area visible to a child, in display order. */
export function visibleActivitiesFor<T extends Pick<ActivityDefinition, 'id' | 'area' | 'order' | 'bands'>>(
  all: readonly T[],
  area: AreaId,
  visibility: ResolvedVisibility,
): T[] {
  return visibleRawFor(all, area, visibility.band, visibility);
}

/**
 * Next saved visibility lists after a parent turns one activity on or off for a child.
 * Returns null when turning it off would leave the area with no visible activity.
 *
 * Turning on another game in an area with a read-time reopened game keeps that reopened game on so
 * the UI matches what the parent saw, without altering saved choices in any other area.
 */
export function toggleActivityVisibility(
  all: readonly Pick<ActivityDefinition, 'id' | 'area' | 'order' | 'bands'>[],
  definition: Pick<ActivityDefinition, 'id' | 'area' | 'bands'>,
  visibility: ResolvedVisibility,
  show: boolean,
): ActivityVisibility | null {
  const { band } = visibility;
  const saved = visibility[RESOLVED_SAVED];
  const hidden = new Set(saved.hiddenActivities.filter((id) => id !== definition.id));
  const shown = new Set(saved.shownActivities.filter((id) => id !== definition.id));
  if (show) {
    if (visibility.restoredIds.length > 0) {
      const restored = new Set(visibility.restoredIds);
      for (const item of all) {
        if (item.area !== definition.area || !restored.has(item.id)) continue;
        if (item.bands.includes(band)) hidden.delete(item.id);
        else shown.add(item.id);
      }
    }
    if (!definition.bands.includes(band)) shown.add(definition.id);
    return {
      hiddenActivities: [...hidden].toSorted(),
      shownActivities: [...shown].toSorted(),
    };
  }
  const currentlyVisible = visibleActivitiesFor(all, definition.area, visibility);
  if (currentlyVisible.length <= 1 && currentlyVisible.some((item) => item.id === definition.id)) {
    return null;
  }
  if (definition.bands.includes(band)) hidden.add(definition.id);
  return {
    hiddenActivities: [...hidden].toSorted(),
    shownActivities: [...shown].toSorted(),
  };
}

/**
 * Ensures switching a child to `band` leaves every area with at least one visible activity.
 * For each empty area, restores the first activity (in display order) that serves `band`, or the
 * first activity in the area if none serve `band`.
 */
export function ensureVisibleForBand<T extends Pick<ActivityDefinition, 'id' | 'area' | 'order' | 'bands'>>(
  all: readonly T[],
  band: Band,
  visibility: ActivityVisibility,
): { readonly next: ActivityVisibility; readonly restored: T[] } {
  const areas = [...new Set(all.map((definition) => definition.area))];
  const hidden = new Set(visibility.hiddenActivities);
  const shown = new Set(visibility.shownActivities);
  const restored: T[] = [];

  for (const area of areas) {
    if (visibleRawFor(all, area, band, { hiddenActivities: [...hidden], shownActivities: [...shown] }).length > 0) {
      continue;
    }
    const candidates = all
      .filter((definition) => definition.area === area)
      .toSorted((a, b) => a.order - b.order || a.id.localeCompare(b.id));
    const pick = candidates.find((definition) => definition.bands.includes(band)) ?? candidates[0];
    if (pick === undefined) continue;
    hidden.delete(pick.id);
    if (!pick.bands.includes(band)) shown.add(pick.id);
    restored.push(pick);
  }

  return {
    next: {
      hiddenActivities: [...hidden].toSorted(),
      shownActivities: [...shown].toSorted(),
    },
    restored,
  };
}
