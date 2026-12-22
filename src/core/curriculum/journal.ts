import { z } from 'zod';
import { t } from '../strings/defineStrings.ts';
import { localDateKey } from '../storage/progress.ts';
import { modules } from './catalog/index.ts';
import { outlines } from './outlines.ts';
import { isSafeId } from '../platform/names.ts';
import { activityStateDocument, localDateSchema } from '../storage/schemas.ts';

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
const progressSchema = z
  .strictObject({
    completed: lessonIds,
    confirmed: lessonIds,
    // The newest day each lesson was finished. Journals saved before this have none.
    days: z.record(lessonId, localDateSchema).default({}),
    pages: z.record(
      id.refine((key) => Object.hasOwn(outlines, key), 'Unknown coloring page'),
      pageSchema,
    ),
  })
  .refine((p) => p.confirmed.every((key) => p.completed.includes(key)), 'Only completed lessons can be signed off');
export type Journal = z.infer<typeof progressSchema>;

export const journalDocument = activityStateDocument({
  schema: progressSchema,
  defaults: (): Journal => ({ completed: [], confirmed: [], days: {}, pages: {} }),
});

export function completeLesson(journal: Journal, lesson: string, finishedAt: Date): Journal {
  return {
    ...journal,
    completed: [...new Set([...journal.completed, lesson])],
    days: { ...journal.days, [lesson]: localDateKey(finishedAt) },
  };
}

export interface FinishedLesson {
  readonly topicTitle: string;
  readonly lessonTitle: string;
  /** The child's local date, YYYY-MM-DD, or null for a lesson finished before dates were kept. */
  readonly lastDay: string | null;
}

/** What a child finished in the Field guide, for a grown-up: newest first, undated last. */
export function finishedLessons(journal: Journal): FinishedLesson[] {
  const done = new Set(journal.completed);
  return modules
    .flatMap((topic) =>
      topic.lessons
        .filter((lesson) => done.has(lesson.id))
        .map((lesson) => ({
          topicTitle: t(topic.title),
          lessonTitle: t(lesson.title),
          lastDay: journal.days[lesson.id] ?? null,
        })),
    )
    .toSorted((a, b) => (b.lastDay ?? '').localeCompare(a.lastDay ?? ''));
}
