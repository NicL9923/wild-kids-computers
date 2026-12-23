import type { AreaId } from '../core/activityKit/defineActivity.ts';

/** The activity the child last opened from each area, so going back lands on its tile. */
const opened = new Map<AreaId, string>();

export function rememberTile(area: AreaId, activityId: string): void {
  opened.set(area, activityId);
}

export function lastTile(area: AreaId): string | undefined {
  return opened.get(area);
}

/** The home map starts the areas afresh: from there, an area is arrived at, not gone back to. */
export function forgetTiles(): void {
  opened.clear();
}
