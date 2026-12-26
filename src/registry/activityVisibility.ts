import {
  resolveActivityVisibility,
  type ActivityVisibility,
  type ResolvedVisibility,
} from '../core/activityKit/visibility.ts';
import type { Band } from '../core/bands.ts';
import { allActivityModules } from './activities.ts';

const allDefinitions = allActivityModules.map((module) => module.definition);

/**
 * Resolves which activities are open to a child in `band` under saved settings, keeping at least
 * one open game in every area. Every reader shares this helper so none can skip the rule.
 */
export function resolvedVisibilityFor(band: Band, visibility: ActivityVisibility): ResolvedVisibility {
  return resolveActivityVisibility(allDefinitions, band, visibility);
}
