import { BANDS, servesBand, visualBand, type Band } from '../bands.ts';
import type { ProgressDocument } from '../storage/schemas.ts';
import type { ActivityDefinition, ActivityGroup, ActivityInput, ActivityReading, AreaId } from './defineActivity.ts';
import type { DifficultyRange } from './difficulty.ts';
import { baseContentBand, isSecureAt, subjectForActivity } from './reach.ts';
import {
  isActivityHidden,
  isActivityVisible,
  isAgeRestricted,
  normalizeVisibility,
  resolveActivityVisibility,
  type ActivityVisibilityInput,
} from './visibility.ts';

/**
 * "Something new": offers at most one game per area (or early-learning group) that a child is
 * ready for, one band up at most, without a grown-up having to hunt for switches.
 *
 * Rules:
 * - Every prerequisite in `follows` must be met (a game without `follows` is never offered).
 * - Never restricted by age, never hidden (directly, by place, or by group), never a safety game,
 *   never already visible, never when the subject's reach is `'age'`.
 * - At most one band up from `visualBand(band)`, and strictly above the child's own band.
 * - For `band-3-5`:
 *   - Never offer games needing `text-entry`, `double-click`, `right-click`, `scroll`, or `zoom`.
 *   - Reading readiness bootstrap: `sight-words` (`reading: 'words'`) is the gateway game, offered
 *     once its non-reading prerequisites (`letter-sounds` and `build-the-word`) are met (or when
 *     Letters reach is `'ahead'`). Every other reading game (`reading: 'words'` or `'sentences'`)
 *     is offered to `band-3-5` only after `sight-words` is secure at level 4 in `band-3-5` (or
 *     when Letters reach is `'ahead'`).
 */

/** The gateway word-reading game that bootstraps reading readiness for ages 3 to 5. */
export const READING_GATEWAY_ID = 'sight-words';
/** The level in `sight-words` at which a 3 to 5 child has shown reading readiness. */
export const READING_READY_LEVEL = 4;

/** Inputs never offered automatically to ages 3 to 5 (a parent can still open those games). */
const YOUNGEST_BLOCKED_INPUTS: ReadonlySet<ActivityInput> = new Set([
  'text-entry',
  'double-click',
  'right-click',
  'scroll',
  'zoom',
]);

export type OfferCandidate = Pick<ActivityDefinition, 'id' | 'area' | 'order' | 'bands' | 'kind' | 'inputs'> & {
  readonly group?: ActivityGroup | undefined;
  readonly restrictedTo?: Band | undefined;
  readonly follows?: readonly string[] | undefined;
  readonly safety?: boolean | undefined;
  readonly reading?: ActivityReading | undefined;
  readonly difficulty?: Readonly<Partial<Record<Band, DifficultyRange>>> | undefined;
};

/**
 * True when a 3 to 5 child has shown they can read printed words (secure at level 4 of
 * `sight-words` in `band-3-5`, or their parent set Letters to `'ahead'`).
 */
export function isReadingReadyForYoungest(progress: ProgressDocument, settings: ActivityVisibilityInput): boolean {
  const normalized = normalizeVisibility(settings);
  if (normalized.reach.letters === 'ahead') return true;
  return isSecureAt(progress.activities[READING_GATEWAY_ID], READING_READY_LEVEL, 'band-3-5');
}

/** True when prerequisite `prereq` has been met by a child in `band`. */
export function isPrerequisiteMet(prereq: OfferCandidate, band: Band, progress: ProgressDocument): boolean {
  const saved = progress.activities[prereq.id];
  if (saved === undefined) return false;
  const contentBand = baseContentBand(prereq.bands, band);

  if (prereq.kind === 'sequence') {
    return saved.lastStepSolved?.includes(contentBand) === true;
  }
  if (prereq.kind === 'rounds') {
    const range = prereq.difficulty?.[contentBand];
    if (range === undefined) return false;
    if (saved.grownFrom === band && servesBand(prereq.bands, band)) return true;
    // For a prerequisite already serving this child's band, require being secure at its top.
    // For a prerequisite itself one band up (such as `sight-words` for band-3-5), require the
    // middle of its range (level 4 for sight-words).
    const requiredLevel = servesBand(prereq.bands, band) ? range.max : Math.floor((range.min + range.max) / 2);
    return isSecureAt(saved, requiredLevel, band);
  }
  return false;
}

/**
 * Picks at most one "something new" activity to offer at the end of `area` (or of the given
 * early-learning `groups` bucket). Returns `null` when nothing is eligible.
 */
export function somethingNewFor<T extends OfferCandidate>(
  allActivities: readonly T[],
  options: {
    readonly area: AreaId;
    readonly groups?: readonly ActivityGroup[] | undefined;
    readonly band: Band;
    readonly settings: ActivityVisibilityInput;
    readonly progress: ProgressDocument;
  },
): T | null {
  const { area, groups, band, progress } = options;
  const settings = normalizeVisibility(options.settings);
  const resolved = resolveActivityVisibility(allActivities, band, settings);
  const byId = new Map(allActivities.map((item) => [item.id, item]));
  const childBandIndex = BANDS.indexOf(visualBand(band));
  const readingReady = band !== 'band-3-5' || isReadingReadyForYoungest(progress, settings);

  const candidates = allActivities
    .filter((activity) => {
      if (activity.area !== area) return false;
      if (groups !== undefined && (activity.group === undefined || !groups.includes(activity.group))) return false;
      if (activity.follows === undefined || activity.follows.length === 0) return false;
      if (activity.safety === true) return false;
      if (isAgeRestricted(activity, band)) return false;
      if (isActivityHidden(activity, settings)) return false;
      if (isActivityVisible(activity, resolved)) return false;

      const subject = subjectForActivity(activity);
      if (settings.reach[subject] === 'age') return false;

      // Strictly one band above the child's band (never younger, never two bands up).
      const youngestBand = activity.bands[0];
      if (youngestBand === undefined || BANDS.indexOf(youngestBand) !== childBandIndex + 1) return false;

      if (band === 'band-3-5') {
        if (activity.inputs.some((input) => YOUNGEST_BLOCKED_INPUTS.has(input))) return false;
        const reading = activity.reading ?? 'none';
        if (reading !== 'none' && activity.id !== READING_GATEWAY_ID && !readingReady) return false;
      }

      return activity.follows.every((prereqId) => {
        const prereq = byId.get(prereqId);
        return prereq !== undefined && isPrerequisiteMet(prereq, band, progress);
      });
    })
    .toSorted((a, b) => a.order - b.order || a.id.localeCompare(b.id));

  return candidates[0] ?? null;
}
