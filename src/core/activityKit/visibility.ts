import { BANDS, type Band } from '../bands.ts';
import type { Settings } from '../storage/schemas.ts';
import type { ActivityDefinition, AreaId } from './defineActivity.ts';

/** Per-child overrides for showing or hiding single activities. */
export type ActivityVisibility = Pick<Settings, 'hiddenActivities' | 'shownActivities'>;

/**
 * True when an activity is open to a child with `band` and parent overrides.
 * `hiddenActivities` always wins if an id somehow appears in both lists.
 */
export function isActivityVisible(
  definition: Pick<ActivityDefinition, 'id' | 'bands'>,
  band: Band,
  visibility: ActivityVisibility,
): boolean {
  if (visibility.hiddenActivities.includes(definition.id)) return false;
  if (definition.bands.includes(band)) return true;
  return visibility.shownActivities.includes(definition.id);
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
  band: Band,
  visibility: ActivityVisibility,
): T[] {
  return all
    .filter((definition) => definition.area === area && isActivityVisible(definition, band, visibility))
    .toSorted((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

/**
 * Next visibility lists after a parent turns one activity on or off for a child.
 * Returns null when turning it off would leave the area with no visible activity.
 */
export function toggleActivityVisibility(
  all: readonly Pick<ActivityDefinition, 'id' | 'area' | 'order' | 'bands'>[],
  definition: Pick<ActivityDefinition, 'id' | 'area' | 'bands'>,
  band: Band,
  visibility: ActivityVisibility,
  show: boolean,
): ActivityVisibility | null {
  const hidden = visibility.hiddenActivities.filter((id) => id !== definition.id);
  const shown = visibility.shownActivities.filter((id) => id !== definition.id);
  if (show) {
    return {
      hiddenActivities: hidden,
      shownActivities: definition.bands.includes(band) ? shown : [...shown, definition.id].toSorted(),
    };
  }
  const currentlyVisible = visibleActivitiesFor(all, definition.area, band, visibility);
  if (currentlyVisible.length <= 1 && currentlyVisible.some((item) => item.id === definition.id)) {
    return null;
  }
  return {
    hiddenActivities: definition.bands.includes(band) ? [...hidden, definition.id].toSorted() : hidden,
    shownActivities: shown,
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
    if (
      visibleActivitiesFor(all, area, band, { hiddenActivities: [...hidden], shownActivities: [...shown] }).length > 0
    ) {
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
