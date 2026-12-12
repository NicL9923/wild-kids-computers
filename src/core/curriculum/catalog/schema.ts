import { z } from 'zod';
import { BANDS } from '../../bands.ts';
import { isSafeId } from '../../platform/names.ts';

const id = z.string().refine(isSafeId, 'Expected a kebab-case ID');
const text = z.string().trim().min(1);
const icon = z.string().regex(/^\p{RGI_Emoji}$/v, 'Expected one emoji');
const choices = z.array(z.tuple([icon, text])).min(2);

const lesson = z
  .strictObject({
    id,
    band: z.enum(BANDS),
    title: text,
    demo: text,
    question: text,
    choices,
    answer: z.int().nonnegative(),
    practice: text,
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
  });

const topic = z
  .strictObject({
    id,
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
