import type { Band } from '../../core/bands.ts';
import type { GuideAccess } from '../../core/curriculum/access.ts';
import type { Settings } from '../../core/storage/schemas.ts';

/** What one child may see in the Field Guide. The rules live in `src/core/curriculum/access.ts`. */
export function lessonAccessFromSettings(
  band: Band,
  settings: Pick<Settings, 'hiddenModules' | 'openedRestricted' | 'reach'>,
): GuideAccess {
  return {
    band,
    hiddenModules: settings.hiddenModules,
    openedRestricted: settings.openedRestricted,
    reach: settings.reach['our-world'],
  };
}
