import { z } from 'zod';
import { BANDS } from '../../bands.ts';
import { isSafeId } from '../../platform/names.ts';
import { CONTENT_RULES, type ContentRuleId } from '../../strings/contentRules.ts';
import { TOPIC_IDS } from '../topicIds.ts';
import { isCatalogIconId, type CatalogIconId } from './icons.ts';

const id = z.string().refine(isSafeId, 'Expected a kebab-case ID');
const text = z.string().trim().min(1);
const icon = z
  .string()
  .refine((value): value is CatalogIconId => isCatalogIconId(value), 'Expected a bundled emoji or glyph ID');
// Three plausible answers, so a guess is not a coin flip.
const choices = z.array(z.tuple([icon, text])).length(3);
const contentRule = z
  .string()
  .refine((value): value is ContentRuleId => Object.hasOwn(CONTENT_RULES, value), 'Unknown content rule');
const allowRules = z
  .array(contentRule)
  .min(1)
  .refine((rules) => new Set(rules).size === rules.length, 'Each allowed rule may appear only once');
const allow = z
  .strictObject({
    title: allowRules.optional(),
    demo: allowRules.optional(),
    question: allowRules.optional(),
    because: allowRules.optional(),
    practice: allowRules.optional(),
    choices: z
      .record(z.string().regex(/^(?:0|[1-9]\d*)$/), allowRules)
      .refine((map) => Object.keys(map).length > 0, 'Allow choices map must not be empty')
      .optional(),
  })
  .refine(
    (entry) =>
      entry.title !== undefined ||
      entry.demo !== undefined ||
      entry.question !== undefined ||
      entry.because !== undefined ||
      entry.practice !== undefined ||
      entry.choices !== undefined,
    'Allow map must name at least one field',
  );

export const PAINT_GUIDES = ['blank', 'storyboard', 'columns', 'grid'] as const;
export type PaintGuide = (typeof PAINT_GUIDES)[number];

const lesson = z
  .strictObject({
    id,
    band: z.enum(BANDS),
    title: text,
    demoIcon: icon,
    demo: text,
    question: text,
    choices,
    answer: z.int().nonnegative(),
    /** One short line that explains the answer. */
    because: text,
    practice: text,
    /** When present, offers opening the paint studio alongside paper on the task screen. */
    paint: z.enum(PAINT_GUIDES).optional(),
    /** Optional matching activity ID for "Try it in the app" after the task. */
    activityId: id.optional(),
    allow: allow.optional(),
  })
  .refine((item) => item.id.endsWith(`-${item.band}`), {
    path: ['id'],
    message: 'Lesson ID must end with its age band',
  })
  .refine((item) => item.answer < item.choices.length, {
    path: ['answer'],
    message: 'Answer must index an available choice',
  })
  .refine((item) => new Set(item.choices.map(([picture]) => picture)).size === item.choices.length, {
    path: ['choices'],
    message: 'Each choice needs a different picture',
  })
  .refine((item) => new Set(item.choices.map(([, label]) => label.toLowerCase())).size === item.choices.length, {
    path: ['choices'],
    message: 'Each choice needs a different spoken label',
  })
  .refine((item) => Object.keys(item.allow?.choices ?? {}).every((index) => Number(index) < item.choices.length), {
    path: ['allow', 'choices'],
    message: 'Allow choice index must refer to an available choice',
  });

const topic = z
  .strictObject({
    id: z.enum(TOPIC_IDS),
    title: text,
    icon,
    lessons: z.array(lesson),
  })
  .refine(({ lessons }) => BANDS.every((band) => lessons.some((item) => item.band === band)), {
    path: ['lessons'],
    message: 'Every age band needs a lesson',
  });

export const catalogSchema = z
  .array(topic)
  .min(1)
  .superRefine((topics, context) => {
    const ids = new Set<string>();
    function register(value: string, path: (number | string)[]): void {
      if (ids.has(value)) context.addIssue({ code: 'custom', path, message: `Duplicate curriculum ID "${value}"` });
      ids.add(value);
    }
    topics.forEach((section, i) => {
      register(section.id, [i, 'id']);
      section.lessons.forEach((item, j) => register(item.id, [i, 'lessons', j, 'id']));
    });
  });
