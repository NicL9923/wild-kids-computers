import type { Band } from '../bands.ts';
import type { ProgressDocument } from '../storage/schemas.ts';

/**
 * First shelf for new 3 to 5 children (appendix 7, section 6).
 *
 * When `firstShelf` is on, a new 3 to 5 child sees about ten starter games in a large area
 * (`early-learning` or `computer-skills`), and more games appear naturally as they play. Any game
 * already practiced, opened by a parent, or found by the child stays visible. A plain "See all"
 * control on the area screen reveals the rest with one press.
 */

export const FIRST_SHELF_BASE_COUNT = 10;
/** Extra games unlocked in the area for each game the child has practiced there. */
export const FIRST_SHELF_STEP_PER_PLAYED = 2;

/** Starter activities for a brand-new 3 to 5 child, drawn from appendix 7. */
export const FIRST_SHELF_STARTERS: ReadonlySet<string> = new Set([
  // Computer skills (10)
  'shell-buttons',
  'wake-the-meadow',
  'follow-the-trail',
  'pop-the-seed-pods',
  'catch-the-fireflies',
  'press-and-hold',
  'pack-the-picnic',
  'any-key-party',
  'find-the-key',
  'space-and-enter',
  // Early learning (10)
  'rhyming-pairs',
  'letter-sounds',
  'count-the-flowers',
  'quick-look',
  'color-match',
  'shape-sorter',
  'find-the-part',
  'memory-pairs',
  'jigsaw',
  'animal-homes',
]);

export interface FirstShelfResult<T> {
  readonly shown: readonly T[];
  readonly hasMore: boolean;
}

/**
 * Filters an area's visible activities for a `band-3-5` child with `firstShelf` enabled.
 * Areas with `FIRST_SHELF_BASE_COUNT` or fewer games, older bands, and `firstShelf: false`
 * return all activities unchanged with `hasMore: false`.
 */
export function filterFirstShelf<T extends { readonly id: string }>(
  activities: readonly T[],
  options: {
    readonly band: Band;
    readonly firstShelf: boolean;
    readonly progress: ProgressDocument;
    readonly shownActivities: readonly string[];
    readonly foundActivities: readonly string[];
  },
): FirstShelfResult<T> {
  const { band, firstShelf, progress, shownActivities, foundActivities } = options;
  if (!firstShelf || band !== 'band-3-5' || activities.length <= FIRST_SHELF_BASE_COUNT) {
    return { shown: activities, hasMore: false };
  }

  const playedIds = new Set(
    activities
      .filter((activity) => (progress.activities[activity.id]?.daysPracticed.length ?? 0) > 0)
      .map((activity) => activity.id),
  );
  const pinned = new Set<string>([
    ...activities.filter((activity) => FIRST_SHELF_STARTERS.has(activity.id)).map((activity) => activity.id),
    ...playedIds,
    ...shownActivities,
    ...foundActivities,
  ]);

  const targetCount = Math.min(
    activities.length,
    FIRST_SHELF_BASE_COUNT + playedIds.size * FIRST_SHELF_STEP_PER_PLAYED,
  );
  const included = new Set<string>();
  for (const activity of activities) {
    if (pinned.has(activity.id)) included.add(activity.id);
  }
  // If starters were hidden or the child has played enough to unlock more, reveal additional
  // activities in display order up to `targetCount`.
  for (const activity of activities) {
    if (included.size >= targetCount) break;
    included.add(activity.id);
  }

  const shown = activities.filter((activity) => included.has(activity.id));
  return { shown, hasMore: shown.length < activities.length };
}
