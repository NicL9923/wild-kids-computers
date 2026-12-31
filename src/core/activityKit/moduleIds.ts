import { isBandAtLeast, type Band } from '../bands.ts';

/**
 * Shared constants for places, reach modes, and reach subjects. Lives in its own leaf module so
 * storage schemas, activity definitions, visibility gates, and reach logic can share these types
 * without circular imports.
 */

export const EARLY_LEARNING_GROUPS = ['letters', 'numbers', 'shapes-and-body', 'puzzles', 'our-world'] as const;
export type EarlyLearningGroup = (typeof EARLY_LEARNING_GROUPS)[number];

/** Every top-level place a parent can hide for a child. Paint studio and Field Guide are places too. */
export const MODULE_PLACES = [
  'paint-studio',
  'early-learning',
  'toy-desktop',
  'computer-skills',
  'robot-painter',
  'life-prep',
  'field-guide',
] as const;

export type ModulePlaceId = (typeof MODULE_PLACES)[number];

/** The youngest age band allowed to see or open each top-level place. */
export const PLACE_MIN_BAND: Readonly<Record<ModulePlaceId, Band>> = {
  'paint-studio': 'band-3-5',
  'early-learning': 'band-3-5',
  'toy-desktop': 'band-3-5',
  'computer-skills': 'band-3-5',
  'robot-painter': 'band-3-5',
  'life-prep': 'band-13-17',
  'field-guide': 'band-3-5',
};

/** True when `band` is old enough for `place`. */
export function isPlaceForBand(place: ModulePlaceId, band: Band): boolean {
  return isBandAtLeast(band, PLACE_MIN_BAND[place]);
}

/** How far content may move past the child's age band for one subject. */
export const REACH_MODES = ['age', 'grow', 'ahead'] as const;
export type Reach = (typeof REACH_MODES)[number];

/** Default reach for every child, new or migrated: grow when ready. */
export const DEFAULT_REACH: Reach = 'grow';

/** The six subjects that each carry their own reach setting. */
export const REACH_SUBJECTS = ['letters', 'numbers', 'puzzles-and-shapes', 'our-world', 'computer', 'robot'] as const;
export type ReachSubject = (typeof REACH_SUBJECTS)[number];

export type ReachBySubject = Readonly<Record<ReachSubject, Reach>>;

export function defaultReachBySubject(): Record<ReachSubject, Reach> {
  return {
    letters: DEFAULT_REACH,
    numbers: DEFAULT_REACH,
    'puzzles-and-shapes': DEFAULT_REACH,
    'our-world': DEFAULT_REACH,
    computer: DEFAULT_REACH,
    robot: DEFAULT_REACH,
  };
}
