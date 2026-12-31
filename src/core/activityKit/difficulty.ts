import { isBandAtLeast, type Band, type ContentBand } from '../bands.ts';
import { MAX_DIFFICULTY, MIN_DIFFICULTY, type ActivityProgress, type RoundOutcome } from '../storage/schemas.ts';

/**
 * The difficulty model. Pure: it reads recent rounds and returns the next level.
 *
 * - It raises the level by one after CLEAN_ROUNDS_TO_RAISE clean rounds in a row played at the
 *   current level. A clean round has no mistakes and no hints.
 * - It lowers the level by one right after a round with STRUGGLE_THRESHOLD or more mistakes and
 *   hints together, so a child who struggles gets help at once.
 * - Ages 9 to 12 new to an activity start in the middle of its range, and a hard round drops two
 *   levels instead of one until the child has had a clean round.
 * - A round that offered two answers is half won by guessing and can never reach that many
 *   slips. So it takes TWO_CHOICE_CLEAN_ROUNDS_TO_RAISE clean rounds to raise, and the level
 *   lowers when the last round and one more of the last TWO_CHOICE_WINDOW were not clean.
 * - It never leaves the range the activity gives for the band.
 */

/** The lowest and highest level an activity offers in one band, on the 1 to 20 scale. */
export interface DifficultyRange {
  readonly min: number;
  readonly max: number;
  /** Optional limit above `max` that a child reaches only by growing. Valid only on the oldest band served. */
  readonly past?: number;
}

/** Clean rounds in a row at one level before the level goes up. */
export const CLEAN_ROUNDS_TO_RAISE = 2;
/** Mistakes plus hints in one round at which the level goes down. */
export const STRUGGLE_THRESHOLD = 3;
/** Clean rounds in a row before the level goes up, when a round offers two answers. */
export const TWO_CHOICE_CLEAN_ROUNDS_TO_RAISE = 4;
/** How far back a two-answer round looks for a second slip before the level goes down. */
export const TWO_CHOICE_WINDOW = 3;

/** Looks up an activity's difficulty range for a content band. */
export function difficultyFor(
  difficulty: Readonly<Partial<Record<Band, DifficultyRange>>>,
  band: ContentBand,
): DifficultyRange | undefined {
  return difficulty[band as Band];
}

/** Throws when a range is not whole numbers with 1 <= min <= max <= 20 (and max < past <= 20 when set). */
export function assertDifficultyRange(range: DifficultyRange, where = 'A difficulty range'): void {
  const { min, max, past } = range;
  if (!Number.isInteger(min) || !Number.isInteger(max)) {
    throw new RangeError(`${where} needs whole numbers, not ${String(min)} to ${String(max)}.`);
  }
  if (min < MIN_DIFFICULTY || max > MAX_DIFFICULTY) {
    throw new RangeError(
      `${where} must stay within ${String(MIN_DIFFICULTY)} to ${String(MAX_DIFFICULTY)}, not ${String(min)} to ${String(max)}.`,
    );
  }
  if (min > max) throw new RangeError(`${where} has min above max: ${String(min)} to ${String(max)}.`);
  if (past !== undefined) {
    if (!Number.isInteger(past)) {
      throw new RangeError(`${where} past limit must be a whole number, not ${String(past)}.`);
    }
    if (past <= max || past > MAX_DIFFICULTY) {
      throw new RangeError(
        `${where} past limit must be above max (${String(max)}) and at most ${String(MAX_DIFFICULTY)}, not ${String(past)}.`,
      );
    }
  }
}

/** Brings a level into the range. A level saved for another band, or a test's level, lands on the nearest end. */
export function clampDifficulty(level: number, range: DifficultyRange): number {
  assertDifficultyRange(range);
  if (!Number.isFinite(level)) return range.min;
  return Math.min(range.max, Math.max(range.min, Math.round(level)));
}

/**
 * The level to start at: the saved one when there is one, otherwise the middle of the range for
 * ages 9 to 12 and the lowest for younger bands.
 */
export function startingDifficulty(
  progress: ActivityProgress | undefined,
  range: DifficultyRange,
  band?: Band,
): number {
  const initial =
    band !== undefined && isBandAtLeast(band, 'band-9-12') ? Math.floor((range.min + range.max) / 2) : range.min;
  return clampDifficulty(progress?.difficulty ?? initial, range);
}

function isClean(round: Pick<RoundOutcome, 'mistakes' | 'hintsUsed'>): boolean {
  return round.mistakes === 0 && round.hintsUsed === 0;
}

function struggled(round: Pick<RoundOutcome, 'mistakes' | 'hintsUsed'>): boolean {
  return round.mistakes + round.hintsUsed >= STRUGGLE_THRESHOLD;
}

type Played = Pick<RoundOutcome, 'mistakes' | 'hintsUsed' | 'level' | 'choices'>;

/**
 * The level for the next round. `rounds` is the recent history, oldest first, ending with the
 * round just played. Each round's `level` says where it was played; a round without one never
 * counts toward a raise. For ages 9 to 12, a hard round drops two levels until the first clean
 * round (`hadCleanRound` remembers one even after it ages out of `rounds`).
 */
export function nextDifficulty(
  current: number,
  rounds: readonly Played[],
  range: DifficultyRange,
  band?: Band,
  hadCleanRound?: boolean,
): number {
  const level = clampDifficulty(current, range);
  const last = rounds.at(-1);
  if (last === undefined) return level;

  const twoChoices = last.choices === 2;
  const slipsAgain =
    twoChoices &&
    !isClean(last) &&
    rounds.slice(-TWO_CHOICE_WINDOW).filter((r) => r.level === level && !isClean(r)).length >= 2;
  if (struggled(last) || slipsAgain) {
    const drop =
      band !== undefined && isBandAtLeast(band, 'band-9-12') && hadCleanRound !== true && !rounds.some(isClean) ? 2 : 1;
    return Math.max(range.min, level - drop);
  }

  const needed = twoChoices ? TWO_CHOICE_CLEAN_ROUNDS_TO_RAISE : CLEAN_ROUNDS_TO_RAISE;
  const recent = rounds.slice(-needed);
  const ready = recent.length === needed && recent.every((r) => r.level === level && isClean(r));
  return ready ? Math.min(range.max, level + 1) : level;
}
