import { BANDS, isBandAtLeast, servesBand, visualBand, type Band } from '../bands.ts';
import { TOPIC_IDS, type TopicId } from '../curriculum/topicIds.ts';
import type { HiddenModules, Settings } from '../storage/schemas.ts';
import { isArea, isAreaForBand, type ActivityDefinition, type AreaId } from './defineActivity.ts';
import {
  defaultReachBySubject,
  isPlaceForBand,
  MODULE_PLACES,
  type EarlyLearningGroup,
  type ModulePlaceId,
} from './moduleIds.ts';
import { baseContentBand, subjectForActivity } from './reach.ts';

/**
 * Per-child visibility settings read by the single activity gate.
 * Every reader passes the child's settings (or builds defaults with `defaultActivityVisibility`).
 */
export type ActivityVisibility = Pick<
  Settings,
  'hiddenActivities' | 'shownActivities' | 'foundActivities' | 'hiddenModules' | 'reach'
>;

export type ActivityVisibilityInput = Pick<Settings, 'hiddenActivities' | 'shownActivities'> &
  Partial<Pick<Settings, 'foundActivities' | 'hiddenModules' | 'reach'>>;

/** Minimal activity metadata needed by the visibility gate. */
export type VisibilityActivity = Pick<ActivityDefinition, 'id' | 'area' | 'order' | 'bands'> & {
  readonly group?: EarlyLearningGroup | undefined;
  readonly restrictedTo?: Band | undefined;
};

const RESOLVED_VISIBILITY: unique symbol = Symbol('ResolvedActivityVisibility');
const RESOLVED_SAVED: unique symbol = Symbol('ResolvedVisibilitySaved');

/**
 * Visibility lists after keeping at least one open game in every non-hidden area for `band` that
 * still has an eligible (non-hidden, right-age) game. Only `resolveActivityVisibility` creates
 * this type, so no reader can skip the single gate.
 */
export interface ResolvedVisibility extends ActivityVisibility {
  readonly [RESOLVED_VISIBILITY]: true;
  readonly [RESOLVED_SAVED]: ActivityVisibility;
  readonly band: Band;
  readonly restoredIds: readonly string[];
}

export function normalizeVisibility(input: ActivityVisibilityInput): ActivityVisibility {
  return {
    hiddenActivities: input.hiddenActivities,
    shownActivities: input.shownActivities,
    foundActivities: input.foundActivities ?? [],
    hiddenModules: input.hiddenModules ?? { places: [], groups: [], topics: [] },
    reach: input.reach ?? defaultReachBySubject(),
  };
}

/** True when `band` is too young for the activity (by its area minimum or its own `restrictedTo`). */
export function isAgeRestricted(definition: Pick<VisibilityActivity, 'area' | 'restrictedTo'>, band: Band): boolean {
  if (!isAreaForBand(definition.area, band)) return true;
  if (definition.restrictedTo !== undefined && !isBandAtLeast(band, definition.restrictedTo)) return true;
  return false;
}

/** True when the activity is hidden directly, through its place, or through its early-learning group. */
export function isActivityHidden(
  definition: Pick<VisibilityActivity, 'id' | 'area' | 'group'>,
  visibility: Pick<ActivityVisibility, 'hiddenActivities' | 'hiddenModules'>,
): boolean {
  if (visibility.hiddenModules.places.includes(definition.area)) return true;
  if (definition.group !== undefined && visibility.hiddenModules.groups.includes(definition.group)) return true;
  return visibility.hiddenActivities.includes(definition.id);
}

/** True when an activity's youngest served band is at most one band above `band`. */
function isWithinOneBandUp(bands: readonly Band[], band: Band): boolean {
  const youngest = bands[0];
  if (youngest === undefined) return false;
  return BANDS.indexOf(youngest) <= BANDS.indexOf(visualBand(band)) + 1;
}

/**
 * The single pure gate deciding whether an activity is open to a child in `band`.
 * Exact order:
 *   1. Age restriction (area min band and `restrictedTo`)
 *   2. Hidden (place, early-learning group, or individual activity)
 *   3. Open by band (`servesBand`)
 *   4. Shown (explicitly opened by a parent)
 *   5. Found (opened by the child from "something new", while subject reach is not `'age'` and at most one band up)
 */
function isVisibleRaw(definition: VisibilityActivity, band: Band, visibility: ActivityVisibility): boolean {
  if (isAgeRestricted(definition, band)) return false;
  if (isActivityHidden(definition, visibility)) return false;
  if (servesBand(definition.bands, band)) return true;
  if (visibility.shownActivities.includes(definition.id)) return true;
  const subject = subjectForActivity(definition);
  if (
    visibility.reach[subject] !== 'age' &&
    visibility.foundActivities.includes(definition.id) &&
    isWithinOneBandUp(definition.bands, band)
  ) {
    return true;
  }
  return false;
}

function visibleRawFor<T extends VisibilityActivity>(
  all: readonly T[],
  area: AreaId,
  band: Band,
  visibility: ActivityVisibility,
): T[] {
  return all
    .filter((definition) => definition.area === area && isVisibleRaw(definition, band, visibility))
    .toSorted((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

/**
 * Resolves what is open to a child in `band` under saved `visibility`, reopening one eligible
 * game in any open, non-hidden area that would otherwise be empty. The result is computed on read
 * and never written back.
 */
export function resolveActivityVisibility(
  all: readonly VisibilityActivity[],
  band: Band,
  input: ActivityVisibilityInput,
): ResolvedVisibility {
  const saved = normalizeVisibility(input);
  const { next, restored } = ensureVisibleForBand(all, band, saved);
  return {
    [RESOLVED_VISIBILITY]: true,
    [RESOLVED_SAVED]: saved,
    band,
    ...next,
    restoredIds: restored.map((item) => item.id),
  };
}

/**
 * True when an activity is open under a resolved visibility.
 * Age restriction and hidden always win.
 */
export function isActivityVisible(definition: VisibilityActivity, visibility: ResolvedVisibility): boolean {
  return isVisibleRaw(definition, visibility.band, visibility);
}

/**
 * The band used for level content when an activity runs. If the activity serves the child's own
 * band, returns that band (or `band-9-12` when a teen inherits 9-12). Otherwise returns the
 * nearest band it serves; on a tie, the youngest band wins.
 */
export function nearestServedBand(served: readonly Band[], childBand: Band): Band {
  return baseContentBand(served, childBand);
}

/** The activities of one area visible to a child, in display order. */
export function visibleActivitiesFor<T extends VisibilityActivity>(
  all: readonly T[],
  area: AreaId,
  visibility: ResolvedVisibility,
): T[] {
  return visibleRawFor(all, area, visibility.band, visibility);
}

/**
 * Next saved visibility lists after a parent turns one activity on or off for a child.
 * Returns null when:
 * - the activity is age-restricted for the child's band,
 * - its place or group is hidden (the parent should unhide the place or group instead), or
 * - turning it off would leave an open area with no visible activity (hide the place instead).
 *
 * Turning off a game the child opened via `foundActivities` adds it to `hiddenActivities` so
 * hidden still wins while `foundActivities` remembers what the child found.
 */
export function toggleActivityVisibility(
  all: readonly VisibilityActivity[],
  definition: VisibilityActivity,
  visibility: ResolvedVisibility,
  show: boolean,
): Pick<Settings, 'hiddenActivities' | 'shownActivities'> | null {
  const { band } = visibility;
  if (isAgeRestricted(definition, band)) return null;
  const saved = visibility[RESOLVED_SAVED];
  if (saved.hiddenModules.places.includes(definition.area)) return null;
  if (definition.group !== undefined && saved.hiddenModules.groups.includes(definition.group)) return null;

  const hidden = new Set(saved.hiddenActivities.filter((id) => id !== definition.id));
  const shown = new Set(saved.shownActivities.filter((id) => id !== definition.id));
  if (show) {
    if (!servesBand(definition.bands, band)) shown.add(definition.id);
    return {
      hiddenActivities: [...hidden].toSorted(),
      shownActivities: [...shown].toSorted(),
    };
  }
  const currentlyVisible = visibleActivitiesFor(all, definition.area, visibility);
  if (currentlyVisible.length <= 1 && currentlyVisible.some((item) => item.id === definition.id)) {
    return null;
  }
  if (servesBand(definition.bands, band) || saved.foundActivities.includes(definition.id)) {
    hidden.add(definition.id);
  }
  return {
    hiddenActivities: [...hidden].toSorted(),
    shownActivities: [...shown].toSorted(),
  };
}

/**
 * Ensures every open, non-hidden area for `band` has at least one visible activity when an
 * eligible candidate exists. May restore ONLY games that are the right age (`!isAgeRestricted`)
 * and NOT hidden (`!isActivityHidden`: never overrides `hiddenActivities`, `hiddenModules.places`,
 * or `hiddenModules.groups`). This is for a change of age, which the parent is told about before
 * saving. Hiding never relies on it: `canHide` refuses to empty a place.
 */
export function ensureVisibleForBand<T extends VisibilityActivity>(
  all: readonly T[],
  band: Band,
  input: ActivityVisibilityInput,
): { readonly next: ActivityVisibility; readonly restored: T[] } {
  const visibility = normalizeVisibility(input);
  const areas = [...new Set(all.map((definition) => definition.area))].filter(
    (area) => isAreaForBand(area, band) && !visibility.hiddenModules.places.includes(area),
  );
  const shown = new Set(visibility.shownActivities);
  const restored: T[] = [];
  const bandIndex = BANDS.indexOf(band);

  for (const area of areas) {
    const current: ActivityVisibility = { ...visibility, shownActivities: [...shown] };
    if (visibleRawFor(all, area, band, current).length > 0) continue;

    const candidates = all
      .filter(
        (definition) =>
          definition.area === area && !isAgeRestricted(definition, band) && !isActivityHidden(definition, visibility),
      )
      .toSorted((a, b) => {
        const aServes = servesBand(a.bands, band) ? 0 : 1;
        const bServes = servesBand(b.bands, band) ? 0 : 1;
        if (aServes !== bServes) return aServes - bServes;
        const aDist = Math.abs(BANDS.indexOf(baseContentBand(a.bands, band)) - bandIndex);
        const bDist = Math.abs(BANDS.indexOf(baseContentBand(b.bands, band)) - bandIndex);
        return aDist - bDist || a.order - b.order || a.id.localeCompare(b.id);
      });
    const pick = candidates[0];
    if (pick === undefined) continue;
    if (!servesBand(pick.bands, band)) shown.add(pick.id);
    restored.push(pick);
  }

  return {
    next: {
      ...visibility,
      hiddenActivities: [...visibility.hiddenActivities].toSorted(),
      shownActivities: [...shown].toSorted(),
    },
    restored,
  };
}

// ---- Module hiding helpers for parent screens and route gates ----------------------------

/** True when `place` is open to a child in `band` under `settings`. */
export function isPlaceOpen(
  place: ModulePlaceId,
  allActivities: readonly VisibilityActivity[],
  band: Band,
  input: ActivityVisibilityInput,
  allTopics: readonly TopicId[] = TOPIC_IDS,
): boolean {
  if (!isPlaceForBand(place, band)) return false;
  const visibility = normalizeVisibility(input);
  if (visibility.hiddenModules.places.includes(place)) return false;
  if (place === 'paint-studio') return true;
  if (place === 'field-guide') {
    return allTopics.some((topic) => !visibility.hiddenModules.topics.includes(topic));
  }
  if (isArea(place)) {
    const resolved = resolveActivityVisibility(allActivities, band, visibility);
    return visibleActivitiesFor(allActivities, place, resolved).length > 0;
  }
  return false;
}

/** All top-level places currently open to a child in `band` under `settings`. */
export function openPlacesFor(
  allActivities: readonly VisibilityActivity[],
  band: Band,
  input: ActivityVisibilityInput,
  allTopics: readonly TopicId[] = TOPIC_IDS,
): ModulePlaceId[] {
  return MODULE_PLACES.filter((place) => isPlaceOpen(place, allActivities, band, input, allTopics));
}

export type HideTarget =
  | { readonly kind: 'place'; readonly place: ModulePlaceId }
  | { readonly kind: 'group'; readonly group: EarlyLearningGroup }
  | { readonly kind: 'topic'; readonly topic: TopicId }
  | { readonly kind: 'activity'; readonly activityId: string };

export type CannotHideReason = 'last-place' | 'would-empty-place' | 'already-hidden' | 'not-available';

export type CanHideResult = { readonly ok: true } | { readonly ok: false; readonly reason: CannotHideReason };

export interface HideContext {
  readonly allActivities: readonly VisibilityActivity[];
  readonly band: Band;
  readonly settings: ActivityVisibilityInput;
  readonly allTopics?: readonly TopicId[];
}

/**
 * Pure check for a parent screen: says whether hiding `target` is allowed and, when refused,
 * why (`last-place`, `would-empty-place`, `already-hidden`, or `not-available`).
 */
export function canHide(target: HideTarget, context: HideContext): CanHideResult {
  const { allActivities, band, allTopics = TOPIC_IDS } = context;
  const settings = normalizeVisibility(context.settings);

  switch (target.kind) {
    case 'place': {
      if (!isPlaceForBand(target.place, band)) return { ok: false, reason: 'not-available' };
      if (settings.hiddenModules.places.includes(target.place)) return { ok: false, reason: 'already-hidden' };
      const open = openPlacesFor(allActivities, band, settings, allTopics);
      if (open.includes(target.place) && open.length <= 1) return { ok: false, reason: 'last-place' };
      return { ok: true };
    }
    case 'group': {
      if (settings.hiddenModules.places.includes('early-learning')) return { ok: false, reason: 'already-hidden' };
      if (settings.hiddenModules.groups.includes(target.group)) return { ok: false, reason: 'already-hidden' };
      const nextSettings: ActivityVisibility = {
        ...settings,
        hiddenModules: {
          ...settings.hiddenModules,
          groups: [...settings.hiddenModules.groups, target.group],
        },
      };
      // Counted before anything is restored: a restored game must not hide that this empties the place.
      if (visibleRawFor(allActivities, 'early-learning', band, nextSettings).length === 0)
        return { ok: false, reason: 'would-empty-place' };
      return { ok: true };
    }
    case 'topic': {
      if (settings.hiddenModules.places.includes('field-guide')) return { ok: false, reason: 'already-hidden' };
      if (settings.hiddenModules.topics.includes(target.topic)) return { ok: false, reason: 'already-hidden' };
      const remaining = allTopics.filter(
        (topic) => topic !== target.topic && !settings.hiddenModules.topics.includes(topic),
      );
      if (remaining.length === 0) return { ok: false, reason: 'would-empty-place' };
      return { ok: true };
    }
    case 'activity': {
      const definition = allActivities.find((item) => item.id === target.activityId);
      if (definition === undefined || isAgeRestricted(definition, band)) {
        return { ok: false, reason: 'not-available' };
      }
      const resolved = resolveActivityVisibility(allActivities, band, settings);
      if (!isActivityVisible(definition, resolved)) return { ok: false, reason: 'already-hidden' };
      const remaining = visibleActivitiesFor(allActivities, definition.area, resolved).filter(
        (item) => item.id !== definition.id,
      );
      if (remaining.length === 0) return { ok: false, reason: 'would-empty-place' };
      return { ok: true };
    }
  }
}

export type ModuleHideTarget = Exclude<HideTarget, { readonly kind: 'activity' }>;

/**
 * Pure transition for hiding or showing a place, early-learning group, or Field Guide topic.
 * Returns null when hiding is refused by `canHide`.
 */
export function toggleModuleHidden(
  target: ModuleHideTarget,
  context: HideContext,
  hide: boolean,
): HiddenModules | null {
  const settings = normalizeVisibility(context.settings);
  if (hide && !canHide(target, context).ok) return null;
  const current = settings.hiddenModules;

  switch (target.kind) {
    case 'place': {
      if (!isPlaceForBand(target.place, context.band)) return null;
      const places = (
        hide ? [...new Set([...current.places, target.place])] : current.places.filter((id) => id !== target.place)
      ).toSorted();
      return { ...current, places };
    }
    case 'group': {
      const groups = (
        hide ? [...new Set([...current.groups, target.group])] : current.groups.filter((id) => id !== target.group)
      ).toSorted();
      return { ...current, groups };
    }
    case 'topic': {
      const topics = (
        hide ? [...new Set([...current.topics, target.topic])] : current.topics.filter((id) => id !== target.topic)
      ).toSorted();
      return { ...current, topics };
    }
  }
}
