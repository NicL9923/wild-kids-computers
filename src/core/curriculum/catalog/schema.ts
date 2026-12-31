import { z } from 'zod';
import { BANDS, CORE_BANDS } from '../../bands.ts';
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

const doItPlace = z
  .strictObject({
    kind: z.literal('place'),
    prompt: text,
    items: z
      .array(
        z.strictObject({
          id,
          icon,
          label: text,
          fits: z.array(id).min(1),
        }),
      )
      .min(2)
      .max(6),
    targets: z
      .array(
        z.strictObject({
          id,
          icon,
          label: text,
          capacity: z.int().min(1).max(6),
        }),
      )
      .min(2)
      .max(4),
  })
  .superRefine((step, context) => {
    const targetIds = new Set(step.targets.map((target) => target.id));
    if (targetIds.size !== step.targets.length) {
      context.addIssue({ code: 'custom', path: ['targets'], message: 'Each target needs a unique ID' });
    }
    const itemIds = new Set(step.items.map((item) => item.id));
    if (itemIds.size !== step.items.length) {
      context.addIssue({ code: 'custom', path: ['items'], message: 'Each item needs a unique ID' });
    }
    step.items.forEach((item, index) => {
      for (const targetId of item.fits) {
        if (!targetIds.has(targetId)) {
          context.addIssue({
            code: 'custom',
            path: ['items', index, 'fits'],
            message: `Unknown target "${targetId}"`,
          });
        }
      }
    });
    const capacity = step.targets.reduce((sum, target) => sum + target.capacity, 0);
    if (capacity < step.items.length) {
      context.addIssue({ code: 'custom', path: ['targets'], message: 'Targets must hold every item' });
    }
  });

const doItOrder = z
  .strictObject({
    kind: z.literal('order'),
    prompt: text,
    items: z
      .array(
        z.strictObject({
          id,
          icon,
          label: text,
        }),
      )
      .min(2)
      .max(5),
  })
  .superRefine((step, context) => {
    if (new Set(step.items.map((item) => item.id)).size !== step.items.length) {
      context.addIssue({ code: 'custom', path: ['items'], message: 'Each step needs a unique ID' });
    }
    if (new Set(step.items.map((item) => item.label.toLowerCase())).size !== step.items.length) {
      context.addIssue({ code: 'custom', path: ['items'], message: 'Each step needs a different spoken label' });
    }
  });

const doItSplit = z
  .strictObject({
    kind: z.literal('split'),
    prompt: text,
    total: z.int().min(2).max(12),
    itemIcon: icon,
    itemLabel: text,
    targets: z
      .array(
        z.strictObject({
          id,
          icon,
          label: text,
          count: z.int().min(1).max(12),
        }),
      )
      .min(2)
      .max(4),
  })
  .superRefine((step, context) => {
    if (new Set(step.targets.map((target) => target.id)).size !== step.targets.length) {
      context.addIssue({ code: 'custom', path: ['targets'], message: 'Each target needs a unique ID' });
    }
    const sum = step.targets.reduce((total, target) => total + target.count, 0);
    if (sum !== step.total) {
      context.addIssue({ code: 'custom', path: ['targets'], message: 'Target counts must add up to total' });
    }
  });

const doItSchema = z.discriminatedUnion('kind', [doItPlace, doItOrder, doItSplit]);

const lesson = z
  .strictObject({
    id,
    band: z.enum(BANDS),
    title: text,
    demoIcon: icon,
    demo: text,
    question: text.optional(),
    choices: choices.optional(),
    answer: z.int().nonnegative().optional(),
    doIt: doItSchema.optional(),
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
    error: 'Lesson ID must end with its age band',
  })
  .superRefine((item, context) => {
    const hasChoice = item.question !== undefined || item.choices !== undefined || item.answer !== undefined;
    if (item.doIt !== undefined) {
      if (hasChoice) {
        context.addIssue({
          code: 'custom',
          path: ['doIt'],
          message: 'A doIt lesson must not also declare question, choices, or answer',
        });
      }
      if (item.allow?.question !== undefined || item.allow?.choices !== undefined) {
        context.addIssue({
          code: 'custom',
          path: ['allow'],
          message: 'A doIt lesson has no question or choices allow rules',
        });
      }
      return;
    }
    if (item.question === undefined) {
      context.addIssue({ code: 'invalid_type', expected: 'string', path: ['question'], message: 'Required' });
    }
    if (item.choices === undefined) {
      context.addIssue({ code: 'invalid_type', expected: 'array', path: ['choices'], message: 'Required' });
    }
    if (item.answer === undefined) {
      context.addIssue({ code: 'invalid_type', expected: 'number', path: ['answer'], message: 'Required' });
    }
    if (item.choices !== undefined) {
      if (item.answer !== undefined && item.answer >= item.choices.length) {
        context.addIssue({
          code: 'custom',
          path: ['answer'],
          message: 'Answer must index an available choice',
        });
      }
      if (new Set(item.choices.map(([picture]) => picture)).size !== item.choices.length) {
        context.addIssue({
          code: 'custom',
          path: ['choices'],
          message: 'Each choice needs a different picture',
        });
      }
      if (new Set(item.choices.map(([, label]) => label.toLowerCase())).size !== item.choices.length) {
        context.addIssue({
          code: 'custom',
          path: ['choices'],
          message: 'Each choice needs a different spoken label',
        });
      }
      if (!Object.keys(item.allow?.choices ?? {}).every((index) => Number(index) < (item.choices?.length ?? 0))) {
        context.addIssue({
          code: 'custom',
          path: ['allow', 'choices'],
          message: 'Allow choice index must refer to an available choice',
        });
      }
    }
  });

const topic = z
  .strictObject({
    id: z.enum(TOPIC_IDS),
    title: text,
    icon,
    lessons: z.array(lesson),
  })
  .refine(({ lessons }) => CORE_BANDS.every((band) => lessons.some((item) => item.band === band)), {
    path: ['lessons'],
    error: 'Every core age band needs a lesson',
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
