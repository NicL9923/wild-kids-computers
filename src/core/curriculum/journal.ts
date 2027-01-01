import { z } from 'zod';
import { isSafeId } from '../platform/names.ts';
import { localDateKey } from '../storage/progress.ts';
import { activityStateDocument, localDateSchema } from '../storage/schemas.ts';
import { t } from '../strings/defineStrings.ts';
import { isLessonAllowed, isTopicVisible, type GuideAccess } from './access.ts';
import { modules } from './catalog/index.ts';
import { PROJECT_TOOLS, type ProjectTool } from './catalog/schema.ts';
import { outlines } from './outlines.ts';

const id = z.string().refine(isSafeId);
const lessons = new Set(modules.flatMap((topic) => topic.lessons.map((lesson) => lesson.id)));
const lessonId = id.refine((key) => lessons.has(key), 'Unknown lesson');
const lessonIds = z
  .array(lessonId)
  .max(1024)
  .transform((values) => [...new Set(values)]);
const revision = z.int().nonnegative();
export const ink = z.enum(['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'white']);
const coordinate = z.int().min(0).max(800);
const stroke = z.strictObject({
  color: ink,
  width: z.int().min(1).max(40),
  points: z
    .array(z.tuple([coordinate, coordinate]))
    .min(1)
    .max(4800),
});
export type Stroke = z.infer<typeof stroke>;
const pageSchema = z
  .strictObject({
    modified: revision,
    fills: z.array(ink.nullable()).max(32),
    lines: z.array(stroke).max(256),
  })
  .refine((page) => page.lines.reduce((count, line) => count + line.points.length, 0) <= 4800);
export type Page = z.infer<typeof pageSchema>;

const projectLinkSchema = z.strictObject({
  tool: z.enum(PROJECT_TOOLS),
  /** Optional saved picture/book/movie ID so the child can come back and improve their work. */
  workId: id.optional(),
  /** Sittings finished so far in this project lesson. */
  sittingsDone: z
    .array(id)
    .max(8)
    .transform((values) => [...new Set(values)]),
  /** Local date the child last worked on this project. */
  lastDay: localDateSchema,
});
type ProjectLink = z.infer<typeof projectLinkSchema>;

const progressSchema = z
  .strictObject({
    completed: lessonIds,
    confirmed: lessonIds,
    // The newest day each lesson was finished. Journals saved before this have none.
    days: z.record(lessonId, localDateSchema).default({}),
    // Lessons that took two or more misses before solving.
    hard: lessonIds.default([]),
    // The newest local day each lesson was revisited in a warm-up.
    reviewed: z.record(lessonId, localDateSchema).default({}),
    // Links from project lessons to their saved work and completed sittings.
    projects: z.record(lessonId, projectLinkSchema).default({}),
    pages: z.record(
      id.refine((key) => Object.hasOwn(outlines, key), 'Unknown coloring page'),
      pageSchema,
    ),
  })
  .refine((p) => p.confirmed.every((key) => p.completed.includes(key)), 'Only completed lessons can be signed off');

export type Journal = z.infer<typeof progressSchema>;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Migrates a v1 Field Guide journal (releases 0.2.0 to 0.5.0) to v2 with nothing lost. */
function migrateJournalV1ToV2(state: unknown): unknown {
  if (!isPlainObject(state)) return state;
  return {
    ...state,
    days: state.days ?? {},
    hard: state.hard ?? [],
    reviewed: state.reviewed ?? {},
    projects: state.projects ?? {},
  };
}

export const journalDocument = activityStateDocument({
  version: 2,
  schema: progressSchema,
  migrations: {
    1: migrateJournalV1ToV2,
  },
  defaults: (): Journal => ({
    completed: [],
    confirmed: [],
    days: {},
    hard: [],
    reviewed: {},
    projects: {},
    pages: {},
  }),
});

export function completeLesson(
  journal: Journal,
  lesson: string,
  finishedAt: Date,
  options?: { readonly hard?: boolean },
): Journal {
  const hardSet = new Set(journal.hard);
  if (options?.hard === true) hardSet.add(lesson);
  else if (options?.hard === false) hardSet.delete(lesson);
  return {
    ...journal,
    completed: [...new Set([...journal.completed, lesson])],
    days: { ...journal.days, [lesson]: localDateKey(finishedAt) },
    hard: [...hardSet],
  };
}

/** Records a warm-up review day (never moving backward if the clock went back) and updates `hard`. */
export function recordWarmupReview(
  journal: Journal,
  lesson: string,
  reviewedAt: Date,
  options?: { readonly clean?: boolean },
): Journal {
  const today = localDateKey(reviewedAt);
  const previous = journal.reviewed[lesson];
  const nextDay = previous !== undefined && previous > today ? previous : today;
  const hardSet = new Set(journal.hard);
  if (options?.clean === true) hardSet.delete(lesson);
  else if (options?.clean === false) hardSet.add(lesson);
  return {
    ...journal,
    reviewed: { ...journal.reviewed, [lesson]: nextDay },
    hard: [...hardSet],
  };
}

/** Saves or updates a project lesson's saved-work link and finished sittings. */
export function saveProjectLink(
  journal: Journal,
  lesson: string,
  update: {
    readonly tool: ProjectTool;
    readonly workId?: string;
    readonly sittingDone?: string;
    readonly workedAt: Date;
  },
): Journal {
  const existing = journal.projects[lesson];
  const sittingsDone = new Set(existing?.sittingsDone ?? []);
  if (update.sittingDone !== undefined) sittingsDone.add(update.sittingDone);
  const workId = update.workId ?? existing?.workId;
  const nextLink: ProjectLink = {
    tool: update.tool,
    ...(workId !== undefined ? { workId } : {}),
    sittingsDone: [...sittingsDone],
    lastDay: localDateKey(update.workedAt),
  };
  return {
    ...journal,
    projects: { ...journal.projects, [lesson]: nextLink },
  };
}

/** Filters a journal view through the single access gate so unavailable lessons never appear. */
export function filterJournalByAccess(journal: Journal, access: GuideAccess): Journal {
  const allowedIds = new Set<string>();
  const visiblePageIds = new Set<string>();
  for (const topic of modules) {
    if (!isTopicVisible(topic.id, access)) continue;
    visiblePageIds.add(topic.id);
    for (const lesson of topic.lessons) {
      if (isLessonAllowed(lesson, access)) allowedIds.add(lesson.id);
    }
  }
  const keepRecord = <V>(record: Readonly<Record<string, V>>): Record<string, V> =>
    Object.fromEntries(Object.entries(record).filter(([key]) => allowedIds.has(key)));
  return {
    completed: journal.completed.filter((key) => allowedIds.has(key)),
    confirmed: journal.confirmed.filter((key) => allowedIds.has(key)),
    days: keepRecord(journal.days),
    hard: journal.hard.filter((key) => allowedIds.has(key)),
    reviewed: keepRecord(journal.reviewed),
    projects: keepRecord(journal.projects),
    pages: Object.fromEntries(Object.entries(journal.pages).filter(([key]) => visiblePageIds.has(key))),
  };
}

export interface FinishedLesson {
  readonly topicTitle: string;
  readonly lessonTitle: string;
  /** The child's local date, YYYY-MM-DD, or null for a lesson finished before dates were kept. */
  readonly lastDay: string | null;
}

/**
 * What a child finished in the Field guide, for a grown-up: newest first, undated last.
 * Passes through the single access gate when `access` is given; without `access`, restricted and
 * parent-opened lessons are never returned.
 */
export function finishedLessons(journal: Journal, access?: GuideAccess): FinishedLesson[] {
  const done = new Set(journal.completed);
  return modules
    .filter((topic) => (access === undefined ? true : isTopicVisible(topic.id, access)))
    .flatMap((topic) =>
      topic.lessons
        .filter((lesson) => {
          if (!done.has(lesson.id)) return false;
          if (access !== undefined) return isLessonAllowed(lesson, access);
          return lesson.restrictedTo === undefined && lesson.parentOpens !== true;
        })
        .map((lesson) => ({
          topicTitle: t(topic.title),
          lessonTitle: t(lesson.title),
          lastDay: journal.days[lesson.id] ?? null,
        })),
    )
    .toSorted((a, b) => (b.lastDay ?? '').localeCompare(a.lastDay ?? ''));
}
