import { z } from 'zod';
import { isSafeId } from '../platform/names.ts';
import { activityProgressSchema, type ActivityProgress, type ProgressDocument, type RoundOutcome } from './schemas.ts';

const reachedStepSchema = z.object({ furthestStep: z.int().min(0) });

/** The child's local calendar date, YYYY-MM-DD. Practice days follow the child's clock. */
export function localDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${String(date.getFullYear()).padStart(4, '0')}-${month}-${day}`;
}

function emptyActivityProgress(): ActivityProgress {
  return { recentRounds: [], daysPracticed: [] };
}

function currentActivityProgress(progress: ProgressDocument, activityId: string): ActivityProgress {
  return Object.hasOwn(progress.activities, activityId)
    ? (progress.activities[activityId] ?? emptyActivityProgress())
    : emptyActivityProgress();
}

/**
 * Adds a finished round to an activity's progress and marks the day practiced. Returns a new
 * document. The schema trims the lists, so the result always saves.
 *
 * `difficulty` is the level for the next round, which the activity kit's difficulty model
 * computes, and `missed` the questions to bring back. Leave either out to keep what is saved.
 */
export function recordRound(
  progress: ProgressDocument,
  activityId: string,
  outcome: Omit<RoundOutcome, 'at'>,
  finishedAt: Date,
  difficulty?: number,
  missed?: readonly string[],
): ProgressDocument {
  const current = currentActivityProgress(progress, activityId);
  const hadCleanRound = current.hadCleanRound === true || (outcome.mistakes === 0 && outcome.hintsUsed === 0);
  return withActivity(progress, activityId, {
    ...current,
    ...(difficulty === undefined ? {} : { difficulty }),
    ...(missed === undefined ? {} : { missed }),
    ...(hadCleanRound ? { hadCleanRound: true } : {}),
    recentRounds: [...current.recentRounds, { ...outcome, at: finishedAt.getTime() }],
    daysPracticed: [...current.daysPracticed, localDateKey(finishedAt)],
  });
}

/**
 * Records that the child reached a step of a sequence activity and marks the day practiced.
 * The furthest step never moves back, so replaying an early step keeps the later ones open.
 */
export function recordStep(
  progress: ProgressDocument,
  activityId: string,
  reachedStep: number,
  finishedAt: Date,
): ProgressDocument {
  const step = reachedStepSchema.parse({ furthestStep: reachedStep }).furthestStep;
  const current = currentActivityProgress(progress, activityId);
  return withActivity(progress, activityId, {
    ...current,
    furthestStep: Math.max(current.furthestStep ?? step, step),
    daysPracticed: [...current.daysPracticed, localDateKey(finishedAt)],
  });
}

/**
 * Marks a day practiced without recording a round, level, or furthest step, so free play and a
 * lesson left partway through still appear in the parent corner.
 */
export function recordPracticeDay(progress: ProgressDocument, activityId: string, practicedAt: Date): ProgressDocument {
  if (!isSafeId(activityId)) throw new RangeError(`activityId must be a safe id: ${JSON.stringify(activityId)}`);
  const current = currentActivityProgress(progress, activityId);
  const day = localDateKey(practicedAt);
  if (current.daysPracticed.includes(day)) return progress;
  return withActivity(progress, activityId, {
    ...current,
    daysPracticed: [...current.daysPracticed, day],
  });
}

/** Validates the activity id and new progress, trimming its lists, and puts it in a new document. */
function withActivity(progress: ProgressDocument, activityId: string, next: unknown): ProgressDocument {
  if (!isSafeId(activityId)) throw new RangeError(`activityId must be a safe id: ${JSON.stringify(activityId)}`);
  return { ...progress, activities: { ...progress.activities, [activityId]: activityProgressSchema.parse(next) } };
}
