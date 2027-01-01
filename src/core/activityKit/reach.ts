import {
  asContentBand,
  BANDS,
  isBandAtLeast,
  servesBand,
  visualBand,
  type Band,
  type ContentBand,
  type LookBand,
} from '../bands.ts';
import { localDateKey } from '../storage/progress.ts';
import type { ActivityProgress, RoundOutcome, SecuredLevel } from '../storage/schemas.ts';
import type { ActivityDefinition, AreaId, RoundsActivityInput } from './defineActivity.ts';
import { clampDifficulty, startingDifficulty, STRUGGLE_THRESHOLD, type DifficultyRange } from './difficulty.ts';
import {
  DEFAULT_REACH,
  defaultReachBySubject,
  REACH_MODES,
  REACH_SUBJECTS,
  type EarlyLearningGroup,
  type Reach,
  type ReachBySubject,
  type ReachSubject,
} from './moduleIds.ts';

export {
  DEFAULT_REACH,
  defaultReachBySubject,
  REACH_MODES,
  REACH_SUBJECTS,
  type Reach,
  type ReachBySubject,
  type ReachSubject,
};

/**
 * Growing in place: pure helpers that compute an activity's allowed level range, the content band
 * for each level, and whether a child is secure at a given level.
 *
 * Rules (build plan & appendix 6 with section 15 corrections):
 * - Reach is `age`, `grow`, or `ahead` per subject (default `grow`).
 * - A child is secure at level L when the last 5 rounds played in their current lookBand are all
 *   at L or above, at least 4 are clean, none was a struggle, and they span at least 2 distinct
 *   local calendar days. For two-choice rounds, 7 of the last 8.
 * - Rounds without a saved `lookBand` (migrated from before v3) or played in another band never
 *   count toward readiness.
 * - Once proved, a level stays proved in that look band (`secured`), so finishing a whole session
 *   in one day never takes back what two days showed.
 * - `per-band` activities never grow in place, and `ahead` does nothing extra for them.
 * - Growth moves at most one band up. `past` is reachable only by growth (never changes where a
 *   new child starts, and never opens under `age`).
 */

/** Standard readiness window and clean count for 3+ choice / open rounds. */
export const SECURE_WINDOW = 5;
export const SECURE_MIN_CLEAN = 4;
/** Readiness window and clean count when rounds offer only 2 choices. */
export const TWO_CHOICE_SECURE_WINDOW = 8;
export const TWO_CHOICE_SECURE_MIN_CLEAN = 7;
/** Distinct local calendar days required to prove readiness rather than one lucky session. */
export const SECURE_MIN_DAYS = 2;

export interface LevelWindow {
  readonly min: number;
  readonly max: number;
  readonly start: number;
}

function subjectForEarlyLearningGroup(group: EarlyLearningGroup | undefined): ReachSubject {
  switch (group) {
    case 'letters':
      return 'letters';
    case 'numbers':
      return 'numbers';
    case 'shapes-and-body':
    case 'puzzles':
      return 'puzzles-and-shapes';
    case 'our-world':
    case undefined:
      return 'our-world';
  }
}

/** Which subject's reach setting governs an activity. */
export function subjectForActivity(definition: {
  readonly area: AreaId;
  readonly group?: EarlyLearningGroup | undefined;
}): ReachSubject {
  switch (definition.area) {
    case 'early-learning':
      return subjectForEarlyLearningGroup(definition.group);
    case 'computer-skills':
    case 'toy-desktop':
      return 'computer';
    case 'robot-painter':
      return 'robot';
    case 'life-prep':
      return 'our-world';
  }
}

/**
 * The base content band for an activity played by a child in `lookBand`:
 * the child's own band if listed, else `visualBand(lookBand)` if teens inherit 9-12, else the
 * nearest band the activity serves (ties go to the youngest band).
 */
export function baseContentBand(served: readonly Band[], lookBand: Band): Band {
  if (served.includes(lookBand)) return lookBand;
  const visual = visualBand(lookBand);
  if (served.includes(visual)) return visual;
  const target = BANDS.indexOf(lookBand);
  let best = served[0] ?? lookBand;
  let bestDistance = Math.abs(BANDS.indexOf(best) - target);
  for (const candidate of served.slice(1)) {
    const distance = Math.abs(BANDS.indexOf(candidate) - target);
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}

function isClean(round: Pick<RoundOutcome, 'mistakes' | 'hintsUsed'>): boolean {
  return round.mistakes === 0 && round.hintsUsed === 0;
}

function struggled(round: Pick<RoundOutcome, 'mistakes' | 'hintsUsed'>): boolean {
  return round.mistakes + round.hintsUsed >= STRUGGLE_THRESHOLD;
}

/**
 * The highest level the recent rounds prove, or null when they prove none.
 * Only rounds saved with `r.lookBand === lookBand` count, so old rounds without a lookBand and
 * rounds played before a band change never trigger readiness.
 */
function provedByRounds(progress: Pick<ActivityProgress, 'recentRounds'>, lookBand: Band): number | null {
  const eligible = progress.recentRounds.filter((round) => round.lookBand === lookBand);
  const twoChoice = eligible.slice(-SECURE_WINDOW).some((round) => round.choices === 2);
  const windowSize = twoChoice ? TWO_CHOICE_SECURE_WINDOW : SECURE_WINDOW;
  const minClean = twoChoice ? TWO_CHOICE_SECURE_MIN_CLEAN : SECURE_MIN_CLEAN;
  if (eligible.length < windowSize) return null;

  const window = eligible.slice(-windowSize);
  let cleanCount = 0;
  let lowest = Number.POSITIVE_INFINITY;
  const days = new Set<string>();
  for (const round of window) {
    if (round.level === undefined || struggled(round)) return null;
    lowest = Math.min(lowest, round.level);
    if (isClean(round)) cleanCount += 1;
    days.add(localDateKey(new Date(round.at)));
  }
  return cleanCount >= minClean && days.size >= SECURE_MIN_DAYS ? lowest : null;
}

type ProvedProgress = Pick<ActivityProgress, 'recentRounds' | 'secured'>;

/** What to save as `secured` after a round: the highest level proved so far in `lookBand`. */
export function securedAfter(progress: ProvedProgress, lookBand: Band): SecuredLevel | undefined {
  const proved = provedByRounds(progress, lookBand);
  const { secured } = progress;
  if (proved === null || (secured?.lookBand === lookBand && secured.level >= proved)) return secured;
  return { lookBand, level: proved };
}

/** True when the child has proved `level` in their current `lookBand`, now or on an earlier day. */
export function isSecureAt(progress: ProvedProgress | undefined, level: number, lookBand: Band): boolean {
  if (progress === undefined) return false;
  const secured = securedAfter(progress, lookBand);
  return secured?.lookBand === lookBand && secured.level >= level;
}

type RoundsMeta = Pick<
  RoundsActivityInput<unknown, unknown>,
  'id' | 'bands' | 'difficulty' | 'scales' | 'restrictedTo'
>;

interface GrowthTarget {
  readonly baseBand: Band;
  readonly baseRange: DifficultyRange;
  /** The highest level reachable by growing, or `baseRange.max` when growth does not apply. */
  readonly ceiling: number;
  /** True when growth reaches a `past` extension on `baseBand` rather than a next served band. */
  readonly isPast: boolean;
}

function growthTargetFor(definition: RoundsMeta, lookBand: Band): GrowthTarget {
  const baseBand = baseContentBand(definition.bands, lookBand);
  const baseRange = definition.difficulty[baseBand];
  if (baseRange === undefined) {
    throw new Error(`Activity ${definition.id} has no difficulty range for ${baseBand}.`);
  }
  if (definition.scales === 'per-band') {
    return { baseBand, baseRange, ceiling: baseRange.max, isPast: false };
  }
  if (definition.restrictedTo !== undefined && !isBandAtLeast(lookBand, definition.restrictedTo)) {
    return { baseBand, baseRange, ceiling: baseRange.max, isPast: false };
  }
  // Growth only moves one band up from a band the activity already serves for this child.
  // An activity opened from a higher band is already at its higher band and does not climb again.
  if (!servesBand(definition.bands, lookBand)) {
    return { baseBand, baseRange, ceiling: baseRange.max, isPast: false };
  }
  const nextBand = BANDS[BANDS.indexOf(baseBand) + 1];
  if (nextBand !== undefined && definition.bands.includes(nextBand)) {
    const nextRange = definition.difficulty[nextBand];
    if (nextRange !== undefined && nextRange.max > baseRange.max) {
      return { baseBand, baseRange, ceiling: nextRange.max, isPast: false };
    }
  }
  if (baseRange.past !== undefined && baseRange.past > baseRange.max) {
    return { baseBand, baseRange, ceiling: baseRange.past, isPast: true };
  }
  return { baseBand, baseRange, ceiling: baseRange.max, isPast: false };
}

/** True when a child in `lookBand` has reached the growth threshold for `definition`. */
export function hasGrownIn(definition: RoundsMeta, lookBand: Band, progress: ActivityProgress | undefined): boolean {
  const { baseRange, ceiling } = growthTargetFor(definition, lookBand);
  if (ceiling <= baseRange.max) return false;
  return isSecureAt(progress, baseRange.max, lookBand);
}

/**
 * The allowed difficulty range and starting level for a rounds activity.
 *
 * - `age`: stays inside the child's own band range.
 * - `grow`: expands to the next band's max (or `past` on the oldest band) once secure at
 *   `baseRange.max` in `lookBand`.
 * - `ahead`: for continuous games with a next band, opens that window immediately and starts a
 *   new game at `baseRange.max`. `per-band` games ignore `ahead`. `past` stays gated on growth
 *   (though `ahead` still starts a new game at `baseRange.max` so the child can grow straight in).
 */
export function levelWindow(
  definition: RoundsMeta,
  lookBand: LookBand | Band,
  reach: Reach,
  progress: ActivityProgress | undefined,
): LevelWindow {
  const { baseRange, ceiling, isPast } = growthTargetFor(definition, lookBand);
  const canGrow = ceiling > baseRange.max;
  const grown =
    canGrow && reach !== 'age' && ((reach === 'ahead' && !isPast) || isSecureAt(progress, baseRange.max, lookBand));
  const min = baseRange.min;
  const max = grown ? ceiling : baseRange.max;
  const start =
    progress?.difficulty !== undefined
      ? clampDifficulty(progress.difficulty, { min, max })
      : reach === 'ahead' && canGrow
        ? baseRange.max
        : startingDifficulty(undefined, { min: baseRange.min, max: baseRange.max }, lookBand);
  return { min, max, start };
}

/**
 * The content band to pass to `generateLevel` for a round at `level`.
 * Stays on the child's base band up to `baseRange.max` (and inside `past`), switching to the next
 * served band once `level` crosses `baseRange.max` in a continuous activity.
 */
export function contentBandAt(
  definition: Pick<ActivityDefinition, 'kind' | 'bands'> & {
    readonly difficulty?: Readonly<Partial<Record<Band, DifficultyRange>>>;
    readonly scales?: 'continuous' | 'per-band';
  },
  lookBand: LookBand | Band,
  level: number,
): ContentBand {
  const baseBand = baseContentBand(definition.bands, lookBand);
  if (definition.kind !== 'rounds' || definition.scales === 'per-band' || definition.difficulty === undefined) {
    return asContentBand(baseBand);
  }
  const baseRange = definition.difficulty[baseBand];
  if (baseRange === undefined || level <= baseRange.max) return asContentBand(baseBand);
  if (servesBand(definition.bands, lookBand)) {
    const nextBand = BANDS[BANDS.indexOf(baseBand) + 1];
    if (nextBand !== undefined && definition.bands.includes(nextBand)) {
      const nextRange = definition.difficulty[nextBand];
      if (nextRange !== undefined && level <= (nextRange.past ?? nextRange.max)) {
        return asContentBand(nextBand);
      }
    }
  }
  return asContentBand(baseBand);
}
