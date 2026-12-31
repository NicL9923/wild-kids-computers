import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { AREAS, isAreaForBand, type AreaId } from '../../src/core/activityKit/defineActivity.ts';
import type { Band } from '../../src/core/bands.ts';

function hasActivityFiles(dir: string): boolean {
  if (!existsSync(dir)) return false;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isFile() && entry.name === 'activity.ts') return true;
    if (entry.isDirectory() && hasActivityFiles(path.join(dir, entry.name))) return true;
  }
  return false;
}

/** Areas open to `band` that currently have at least one activity defined in the repository. */
export function openAreasFor(band: Band): AreaId[] {
  return AREAS.filter((area) => isAreaForBand(area, band) && hasActivityFiles(path.resolve('src/features', area)));
}
