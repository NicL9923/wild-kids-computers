import type { AreaId } from '../core/activityKit/defineActivity.ts';

/**
 * Lightweight build-time presence check for optional areas so the home screen stays under its
 * startup script budget when an area has no activities yet. Non-eager globs emit no static
 * imports and load zero activity chunks at startup.
 */
const lifePrepFiles = import.meta.glob('/src/features/life-prep/**/activity.ts');

export function areaHasDefinedActivities(area: AreaId): boolean {
  return area === 'life-prep' ? Object.keys(lifePrepFiles).length > 0 : true;
}
