import { isBandAtLeast } from '../bands.ts';
import { localDateKey } from '../storage/progress.ts';
import { isLessonAllowed, visibleTopics, type GuideAccess } from './access.ts';
import { warmupQuestionFor, type Lesson, type Topic, type WarmupQuestion } from './catalog/buildTopic.ts';
import type { Journal } from './journal.ts';

/** Warm-up questions begin from age 6. */
const WARMUP_MIN_BAND = 'band-6-8' as const;

/** A finished lesson becomes eligible for a warm-up after at least 7 local calendar days. */
const WARMUP_MIN_DAYS = 7;

const DAY_MS = 86_400_000;
const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseDayUtcMs(day: string): number | null {
  const match = DAY_PATTERN.exec(day);
  if (match === null) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const date = Number(match[3]);
  const ms = Date.UTC(year, month - 1, date);
  const check = new Date(ms);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== date) {
    return null;
  }
  return ms;
}

/**
 * Signed whole calendar days from `fromDay` to `toDay`. Negative when the clock moved backward.
 * Returns null if either string is not a real YYYY-MM-DD date.
 */
export function calendarDaysBetween(fromDay: string, toDay: string): number | null {
  const from = parseDayUtcMs(fromDay);
  const to = parseDayUtcMs(toDay);
  if (from === null || to === null) return null;
  return Math.round((to - from) / DAY_MS);
}

function stableTie(text: string, seed: number): number {
  let hash = (0x811c9dc5 ^ seed) >>> 0;
  for (const ch of text) hash = Math.imul(hash ^ (ch.codePointAt(0) ?? 0), 0x01000193) >>> 0;
  return hash;
}

export interface WarmupCandidate {
  readonly topic: Topic;
  readonly lesson: Lesson;
  readonly question: WarmupQuestion;
  readonly lastDay: string;
}

/**
 * Picks at most one warm-up question to open a Field Guide visit, from age 6 up.
 *
 * Rules:
 * - Only from lessons completed at least 7 calendar days ago (and not reviewed within 7 days).
 * - Uses the single access/restriction gate: never picks a restricted, unopened, or hidden-topic lesson.
 * - A clock that moves backward produces negative day differences (< 7) and never breaks or falsely fires.
 * - Prefers lessons that were hard before, then longest since last seen.
 */
export function pickWarmup(
  topics: readonly Topic[],
  journal: Journal,
  access: GuideAccess,
  now: Date,
  seed = 0,
): WarmupCandidate | null {
  if (!isBandAtLeast(access.band, WARMUP_MIN_BAND)) return null;

  const today = localDateKey(now);
  const completed = new Set(journal.completed);
  const hard = new Set(journal.hard);

  interface Scored extends WarmupCandidate {
    readonly isHard: boolean;
    readonly ageDays: number;
    readonly tie: number;
  }

  const eligible: Scored[] = [];

  for (const topic of visibleTopics(topics, access)) {
    for (const lesson of topic.lessons) {
      if (!completed.has(lesson.id)) continue;
      if (!isLessonAllowed(lesson, access)) continue;
      const question = warmupQuestionFor(lesson);
      if (question === null) continue;

      const completedDay = journal.days[lesson.id];
      const reviewedDay = journal.reviewed[lesson.id];
      if (completedDay === undefined && reviewedDay === undefined) continue;

      const sinceCompleted = completedDay === undefined ? null : calendarDaysBetween(completedDay, today);
      const sinceReviewed = reviewedDay === undefined ? null : calendarDaysBetween(reviewedDay, today);

      // If the clock moved backward relative to either recorded day, skip safely.
      if (completedDay !== undefined && (sinceCompleted === null || sinceCompleted < WARMUP_MIN_DAYS)) continue;
      if (reviewedDay !== undefined && (sinceReviewed === null || sinceReviewed < WARMUP_MIN_DAYS)) continue;

      const lastDay =
        reviewedDay !== undefined && (completedDay === undefined || reviewedDay > completedDay)
          ? reviewedDay
          : (completedDay ?? reviewedDay);
      if (lastDay === undefined) continue;

      const ageDays = calendarDaysBetween(lastDay, today);
      if (ageDays === null || ageDays < WARMUP_MIN_DAYS) continue;

      eligible.push({
        topic,
        lesson,
        question,
        lastDay,
        isHard: hard.has(lesson.id),
        ageDays,
        tie: stableTie(lesson.id, seed),
      });
    }
  }

  if (eligible.length === 0) return null;

  eligible.sort((a, b) => {
    if (a.isHard !== b.isHard) return a.isHard ? -1 : 1;
    if (a.ageDays !== b.ageDays) return b.ageDays - a.ageDays;
    return a.tie - b.tie;
  });

  const picked = eligible[0];
  if (picked === undefined) return null;
  return { topic: picked.topic, lesson: picked.lesson, question: picked.question, lastDay: picked.lastDay };
}
