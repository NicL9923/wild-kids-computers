import type { ModulePlaceId } from '../core/activityKit/moduleIds.ts';
import {
  isPlaceOpen,
  openPlacesFor,
  resolveActivityVisibility,
  type ActivityVisibilityInput,
  type ResolvedVisibility,
} from '../core/activityKit/visibility.ts';
import type { Band } from '../core/bands.ts';
import { allActivityModules } from './activities.ts';

const allDefinitions = allActivityModules.map((module) => module.definition);

/**
 * Resolves which activities are open to a child in `band` under saved settings, keeping at least
 * one open game in every non-hidden area that still has an eligible game. Every reader shares
 * this helper so none can skip the single gate.
 */
export function resolvedVisibilityFor(band: Band, visibility: ActivityVisibilityInput): ResolvedVisibility {
  return resolveActivityVisibility(allDefinitions, band, visibility);
}

/**
 * Whether the paint studio is open to a child in `band`. Buttons elsewhere that lead there ask this
 * first, so none leads a child to a closed place.
 */
export function isPaintStudioOpen(band: Band, visibility: ActivityVisibilityInput): boolean {
  return isPlaceOpen('paint-studio', allDefinitions, band, visibility);
}

/** All top-level places open to a child in `band` under saved settings. */
export function openPlacesForBand(band: Band, visibility: ActivityVisibilityInput): ModulePlaceId[] {
  return openPlacesFor(allDefinitions, band, visibility);
}
