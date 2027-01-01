import { isBandAtLeast, type Band, type ContentBand, type LookBand } from '../../bands.ts';
import type { ActivityProgress } from '../../storage/schemas.ts';
import type { ActivityDefinition } from '../defineActivity.ts';
import { clampDifficulty } from '../difficulty.ts';
import { createRandom, roundSeed } from '../random.ts';
import { contentBandAt, levelWindow, subjectForActivity } from '../reach.ts';
import type { ReachBySubject } from '../moduleIds.ts';
import {
  isActivityVisible,
  isAgeRestricted,
  resolveActivityVisibility,
  type ActivityVisibilityInput,
  type VisibilityActivity,
} from '../visibility.ts';

/**
 * Pure selector for the short mixed set (ages 6 and up): picks three rounds activities the child
 * may see and has already played, never a hidden or restricted one, and computes each round's
 * level from the child's own look band and reach.
 */

export const MIXED_SET_ID = 'mixed-set';
const MIXED_SET_COUNT = 3;
const MIXED_SET_MIN_BAND: Band = 'band-6-8';

export type MixedCandidate = VisibilityActivity & Pick<ActivityDefinition, 'kind'>;

/** True when the child has played this activity before (at least one round or practice day). */
export function hasPlayedActivity(progress: ActivityProgress | undefined): boolean {
  if (progress === undefined) return false;
  return progress.recentRounds.length > 0 || progress.daysPracticed.length > 0;
}

/**
 * Activities eligible for a child's mixed set:
 * - child is at least `band-6-8`
 * - `kind === 'rounds'` and not `mixed-set` itself
 * - not age-restricted for `lookBand`
 * - visible under `resolveActivityVisibility` (never hidden by place, group, or activity)
 * - already played by this child
 */
export interface ProgressActivities {
  readonly activities: Readonly<Record<string, ActivityProgress | undefined>>;
}

export function eligibleMixedActivities<T extends MixedCandidate>(
  all: readonly T[],
  lookBand: LookBand,
  visibilityInput: ActivityVisibilityInput,
  progress: ProgressActivities,
): T[] {
  if (!isBandAtLeast(lookBand, MIXED_SET_MIN_BAND)) return [];
  const resolved = resolveActivityVisibility(all, lookBand, visibilityInput);
  return all.filter((definition) => {
    if (definition.kind !== 'rounds') return false;
    if (definition.id === MIXED_SET_ID) return false;
    if (isAgeRestricted(definition, lookBand)) return false;
    if (!isActivityVisible(definition, resolved)) return false;
    return hasPlayedActivity(progress.activities[definition.id]);
  });
}

function bucketOf(activity: Pick<MixedCandidate, 'area' | 'group'>): string {
  return `${activity.area}:${activity.group ?? ''}`;
}

/**
 * Picks `count` distinct activities from `eligible` using `seed`, preferring activities from
 * different areas or early-learning groups so the short set genuinely mixes skills. Returns null
 * when fewer than `count` eligible activities exist.
 */
export function pickMixedSet<T extends MixedCandidate>(
  eligible: readonly T[],
  seed: number,
  count = MIXED_SET_COUNT,
): T[] | null {
  if (eligible.length < count) return null;
  const random = createRandom(seed);
  const shuffled = random.shuffle(eligible);
  const chosen: T[] = [];
  const usedBuckets = new Set<string>();

  for (const item of shuffled) {
    const bucket = bucketOf(item);
    if (usedBuckets.has(bucket)) continue;
    usedBuckets.add(bucket);
    chosen.push(item);
    if (chosen.length === count) return chosen;
  }

  for (const item of shuffled) {
    if (chosen.some((picked) => picked.id === item.id)) continue;
    chosen.push(item);
    if (chosen.length === count) return chosen;
  }
  return chosen;
}

export interface MixedRoundSetup {
  readonly difficulty: number;
  readonly contentBand: ContentBand;
  readonly lookBand: LookBand;
  readonly seed: number;
}

/**
 * Computes the difficulty, content band, and deterministic seed for one slot of the mixed set,
 * always keeping the child's own `lookBand` for target size and speech.
 */
export function mixedRoundSetup(
  definition: Pick<
    Extract<ActivityDefinition, { kind: 'rounds' }>,
    'id' | 'area' | 'group' | 'bands' | 'difficulty' | 'scales' | 'kind'
  >,
  lookBand: LookBand,
  reachBySubject: ReachBySubject,
  progress: ProgressActivities,
  sessionSeed: number,
  slotIndex: number,
): MixedRoundSetup {
  const saved = progress.activities[definition.id];
  const reach = reachBySubject[subjectForActivity(definition)];
  const window = levelWindow(definition, lookBand, reach, saved);
  const difficulty =
    saved?.difficulty === undefined
      ? window.start
      : clampDifficulty(saved.difficulty, { min: window.min, max: window.max });
  const contentBand = contentBandAt(definition, lookBand, difficulty);
  return {
    difficulty,
    contentBand,
    lookBand,
    seed: roundSeed(sessionSeed, slotIndex),
  };
}
