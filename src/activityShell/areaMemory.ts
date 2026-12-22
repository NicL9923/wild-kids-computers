import type { AreaId } from '../core/activityKit/defineActivity.ts';

/**
 * Where each child was in each area: the tile just played, or the first tile of the page they
 * turned to. Kept while the app runs, so coming back from an activity or the meadow shows the
 * same page. A fresh start opens on the first page.
 */
const places = new Map<string, string>();

const key = (profileId: string, area: AreaId) => `${profileId}/${area}`;

export function placeInArea(profileId: string, area: AreaId): string | null {
  return places.get(key(profileId, area)) ?? null;
}

export function rememberPlaceInArea(profileId: string, area: AreaId, activityId: string): void {
  places.set(key(profileId, area), activityId);
}
