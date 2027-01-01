import { z } from 'zod';
import { BANDS, CORE_BANDS, isBandAtLeast, visualBand } from '../../bands.ts';
import { isSafeId } from '../../platform/names.ts';
import { CONTENT_RULES, type ContentRuleId } from '../../strings/contentRules.ts';
import { TOPIC_IDS } from '../topicIds.ts';
import { WORD_BUDGETS } from '../wordBudget.ts';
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
    steps: z
      .record(z.string().min(1), allowRules)
      .refine((map) => Object.keys(map).length > 0, 'Allow steps map must not be empty')
      .optional(),
  })
  .refine(
    (entry) =>
      entry.title !== undefined ||
      entry.demo !== undefined ||
      entry.question !== undefined ||
      entry.because !== undefined ||
      entry.practice !== undefined ||
      entry.choices !== undefined ||
      entry.steps !== undefined,
    'Allow map must name at least one field',
  );

export const PAINT_GUIDES = ['blank', 'storyboard', 'columns', 'grid'] as const;
export type PaintGuide = (typeof PAINT_GUIDES)[number];

/** The making tools a multi-sitting Field Guide project can open and return to. */
export const PROJECT_TOOLS = ['paint', 'book', 'movie', 'robot', 'toy-table'] as const;
export type ProjectTool = (typeof PROJECT_TOOLS)[number];

const projectSittingSchema = z.strictObject({
  id,
  title: text,
  prompt: text,
  /** Optional tool for this sitting when a project uses a second tool (for example robot then paint). */
  tool: z.enum(PROJECT_TOOLS).optional(),
  /** Optional paint guide when the sitting uses `paint`. */
  paint: z.enum(PAINT_GUIDES).optional(),
});

const projectSchema = z
  .strictObject({
    tool: z.enum(PROJECT_TOOLS),
    paint: z.enum(PAINT_GUIDES).optional(),
    sittings: z.array(projectSittingSchema).min(2).max(3),
    improve: text,
  })
  .superRefine((project, context) => {
    if (new Set(project.sittings.map((sitting) => sitting.id)).size !== project.sittings.length) {
      context.addIssue({ code: 'custom', path: ['sittings'], message: 'Each sitting needs a unique ID' });
    }
  });

function validatePlaceStep(
  items: readonly { readonly id: string; readonly fits: readonly string[] }[],
  targets: readonly { readonly id: string; readonly capacity: number }[],
  context: z.RefinementCtx,
): void {
  const targetIds = new Set(targets.map((target) => target.id));
  if (targetIds.size !== targets.length) {
    context.addIssue({ code: 'custom', path: ['targets'], message: 'Each target needs a unique ID' });
  }
  const itemIds = new Set(items.map((item) => item.id));
  if (itemIds.size !== items.length) {
    context.addIssue({ code: 'custom', path: ['items'], message: 'Each item needs a unique ID' });
  }
  items.forEach((item, index) => {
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
  const capacity = targets.reduce((sum, target) => sum + target.capacity, 0);
  if (capacity < items.length) {
    context.addIssue({ code: 'custom', path: ['targets'], message: 'Targets must hold every item' });
  }
}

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
          whyWrong: text.optional(),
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
  .superRefine((step, context) => validatePlaceStep(step.items, step.targets, context));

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

// ---- Growing lesson step schemas ----------------------------------------------------------

const sayStepSchema = z.strictObject({
  kind: z.literal('say'),
  icon,
  text,
  /** Marks a "why" explanation step, required for band-9-12 and up. */
  role: z.enum(['intro', 'why', 'explain']).optional(),
});

const showStepSchema = z
  .strictObject({
    kind: z.literal('show'),
    text,
    visuals: z
      .array(
        z.strictObject({
          icon,
          label: text,
        }),
      )
      .min(1)
      .max(3),
  })
  .superRefine((step, context) => {
    if (new Set(step.visuals.map((visual) => visual.label.toLowerCase())).size !== step.visuals.length) {
      context.addIssue({ code: 'custom', path: ['visuals'], message: 'Each picture needs a different spoken label' });
    }
  });

const predictStepSchema = z
  .strictObject({
    kind: z.literal('predict'),
    prompt: text,
    choices: z
      .array(z.tuple([icon, text]))
      .min(2)
      .max(3),
    revealIcon: icon,
    reveal: text,
  })
  .superRefine((step, context) => {
    if (new Set(step.choices.map(([picture]) => picture)).size !== step.choices.length) {
      context.addIssue({ code: 'custom', path: ['choices'], message: 'Each prediction needs a different picture' });
    }
    if (new Set(step.choices.map(([, label]) => label.toLowerCase())).size !== step.choices.length) {
      context.addIssue({
        code: 'custom',
        path: ['choices'],
        message: 'Each prediction needs a different spoken label',
      });
    }
  });

const chooseStepChoiceSchema = z.strictObject({
  icon,
  label: text,
  whyWrong: text.optional(),
});

const chooseStepSchema = z
  .strictObject({
    kind: z.literal('choose'),
    prompt: text,
    choices: z.array(chooseStepChoiceSchema).length(3),
    answer: z.int().min(0).max(2),
    because: text,
    /** Marks a question that uses the idea in a new situation, required for band-9-12 and up. */
    situation: z.enum(['check', 'apply']).optional(),
  })
  .superRefine((step, context) => {
    if (new Set(step.choices.map((choice) => choice.icon)).size !== step.choices.length) {
      context.addIssue({ code: 'custom', path: ['choices'], message: 'Each choice needs a different picture' });
    }
    if (new Set(step.choices.map((choice) => choice.label.toLowerCase())).size !== step.choices.length) {
      context.addIssue({ code: 'custom', path: ['choices'], message: 'Each choice needs a different spoken label' });
    }
    if (step.choices[step.answer]?.whyWrong !== undefined) {
      context.addIssue({
        code: 'custom',
        path: ['choices', step.answer, 'whyWrong'],
        message: 'The right answer must not carry a whyWrong line',
      });
    }
  });

const sortStepSchema = z
  .strictObject({
    kind: z.literal('sort'),
    prompt: text,
    groups: z
      .array(
        z.strictObject({
          id,
          icon,
          label: text,
        }),
      )
      .min(2)
      .max(3),
    items: z
      .array(
        z.strictObject({
          id,
          icon,
          label: text,
          group: id,
          whyWrong: text.optional(),
        }),
      )
      .min(2)
      .max(6),
    because: text,
  })
  .superRefine((step, context) => {
    const groupIds = new Set(step.groups.map((group) => group.id));
    if (groupIds.size !== step.groups.length) {
      context.addIssue({ code: 'custom', path: ['groups'], message: 'Each group needs a unique ID' });
    }
    if (new Set(step.items.map((item) => item.id)).size !== step.items.length) {
      context.addIssue({ code: 'custom', path: ['items'], message: 'Each item needs a unique ID' });
    }
    step.items.forEach((item, index) => {
      if (!groupIds.has(item.group)) {
        context.addIssue({
          code: 'custom',
          path: ['items', index, 'group'],
          message: `Unknown group "${item.group}"`,
        });
      }
    });
  });

const orderStepSchema = z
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
    because: text,
  })
  .superRefine((step, context) => {
    if (new Set(step.items.map((item) => item.id)).size !== step.items.length) {
      context.addIssue({ code: 'custom', path: ['items'], message: 'Each step needs a unique ID' });
    }
    if (new Set(step.items.map((item) => item.label.toLowerCase())).size !== step.items.length) {
      context.addIssue({ code: 'custom', path: ['items'], message: 'Each step needs a different spoken label' });
    }
  });

const boardAreaSchema = z
  .strictObject({
    x: z.number().min(0).max(100),
    y: z.number().min(0).max(100),
    width: z.number().gt(0).max(100),
    height: z.number().gt(0).max(100),
  })
  .refine((area) => area.x + area.width <= 100 && area.y + area.height <= 100, {
    error: 'Target area must stay inside the board',
  });

const placeStepSchema = z
  .strictObject({
    kind: z.literal('place'),
    prompt: text,
    board: icon.optional(),
    items: z
      .array(
        z.strictObject({
          id,
          icon,
          label: text,
          fits: z.array(id).min(1),
          whyWrong: text.optional(),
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
          area: boardAreaSchema.optional(),
        }),
      )
      .min(2)
      .max(4),
    because: text,
  })
  .superRefine((step, context) => {
    validatePlaceStep(step.items, step.targets, context);
    if (step.board !== undefined) {
      step.targets.forEach((target, index) => {
        if (target.area === undefined) {
          context.addIssue({
            code: 'custom',
            path: ['targets', index, 'area'],
            message: 'A place step with a board needs an area for every target',
          });
        }
      });
    } else {
      step.targets.forEach((target, index) => {
        if (target.area !== undefined) {
          context.addIssue({
            code: 'custom',
            path: ['targets', index, 'area'],
            message: 'Target areas require a board',
          });
        }
      });
    }
  });

const matchStepSchema = z
  .strictObject({
    kind: z.literal('match'),
    prompt: text,
    pairs: z
      .array(
        z.strictObject({
          id,
          leftIcon: icon,
          leftLabel: text,
          rightIcon: icon,
          rightLabel: text,
          whyWrong: text.optional(),
        }),
      )
      .min(2)
      .max(4),
    because: text,
  })
  .superRefine((step, context) => {
    if (new Set(step.pairs.map((pair) => pair.id)).size !== step.pairs.length) {
      context.addIssue({ code: 'custom', path: ['pairs'], message: 'Each pair needs a unique ID' });
    }
    if (new Set(step.pairs.map((pair) => pair.leftLabel.toLowerCase())).size !== step.pairs.length) {
      context.addIssue({ code: 'custom', path: ['pairs'], message: 'Each left item needs a different label' });
    }
    if (new Set(step.pairs.map((pair) => pair.rightLabel.toLowerCase())).size !== step.pairs.length) {
      context.addIssue({ code: 'custom', path: ['pairs'], message: 'Each right item needs a different label' });
    }
  });

const tryStepSchema = z.strictObject({
  kind: z.literal('try'),
  icon: icon.optional(),
  text,
  because: text.optional(),
});

const lessonStepSchema = z.discriminatedUnion('kind', [
  sayStepSchema,
  showStepSchema,
  predictStepSchema,
  chooseStepSchema,
  sortStepSchema,
  orderStepSchema,
  placeStepSchema,
  matchStepSchema,
  tryStepSchema,
]);

export type RawLessonStep = z.infer<typeof lessonStepSchema>;

const INTERACTIVE_STEP_KINDS = new Set(['choose', 'sort', 'order', 'place', 'match']);

const whyWrongMap = z.record(z.string().regex(/^(?:0|[1-9]\d*)$/), text);

const lesson = z
  .strictObject({
    id,
    band: z.enum(BANDS),
    title: text,
    demoIcon: icon,
    demo: text.optional(),
    question: text.optional(),
    choices: choices.optional(),
    answer: z.int().nonnegative().optional(),
    /** Optional per-choice explanation spoken on a first miss in a legacy choice check. */
    whyWrong: whyWrongMap.optional(),
    doIt: doItSchema.optional(),
    /** Ordered steps for lessons that grow with age. Replaces demo/question/choices/doIt. */
    steps: z.array(lessonStepSchema).min(2).max(6).optional(),
    /** One short line that explains the answer. */
    because: text,
    /** Required for legacy lessons; derived from the closing `try` step when omitted on stepped lessons. */
    practice: text.optional(),
    /** When present, offers opening the paint studio alongside paper on the task screen. */
    paint: z.enum(PAINT_GUIDES).optional(),
    /** Optional matching activity ID for "Try it in the app" after the task. */
    activityId: id.optional(),
    /** Optional multi-sitting project format linking to a making tool and saved work. */
    project: projectSchema.optional(),
    /** Youngest age band allowed to open this lesson. Growth and parent switches never pass it. */
    restrictedTo: z.enum(BANDS).optional(),
    /** When true, the lesson stays hidden until a parent explicitly opens it for the child. */
    parentOpens: z.boolean().optional(),
    allow: allow.optional(),
  })
  .refine((item) => item.id.endsWith(`-${item.band}`), {
    path: ['id'],
    error: 'Lesson ID must end with its age band',
  })
  .superRefine((item, context) => {
    if (item.restrictedTo !== undefined && !isBandAtLeast(item.band, item.restrictedTo)) {
      context.addIssue({
        code: 'custom',
        path: ['restrictedTo'],
        message: `restrictedTo is ${item.restrictedTo}, so band cannot be ${item.band}`,
      });
    }

    const hasChoice =
      item.question !== undefined ||
      item.choices !== undefined ||
      item.answer !== undefined ||
      item.whyWrong !== undefined;

    if (item.steps !== undefined) {
      if (item.doIt !== undefined || hasChoice || item.demo !== undefined) {
        context.addIssue({
          code: 'custom',
          path: ['steps'],
          message: 'A stepped lesson must not also declare demo, doIt, question, choices, or answer',
        });
      }
      const budget = WORD_BUDGETS[visualBand(item.band)];
      if (item.steps.length < budget.minSteps || item.steps.length > budget.maxSteps) {
        context.addIssue({
          code: 'custom',
          path: ['steps'],
          message: `${item.band} stepped lessons need ${budget.minSteps} to ${budget.maxSteps} steps, got ${item.steps.length}`,
        });
      }
      if (item.steps.at(-1)?.kind !== 'try') {
        context.addIssue({
          code: 'custom',
          path: ['steps', item.steps.length - 1],
          message: 'The last step of a stepped lesson must be a try step',
        });
      }
      const interactive = item.steps.filter((step) => INTERACTIVE_STEP_KINDS.has(step.kind));
      if (interactive.length === 0) {
        context.addIssue({
          code: 'custom',
          path: ['steps'],
          message: 'A stepped lesson needs at least one check or interactive step',
        });
      }
      if (isBandAtLeast(item.band, 'band-9-12')) {
        const hasWhy = item.steps.some((step) => step.kind === 'say' && step.role === 'why');
        if (!hasWhy) {
          context.addIssue({
            code: 'custom',
            path: ['steps'],
            message: 'A band-9-12 or older stepped lesson needs a say step with role "why"',
          });
        }
        const hasApply = item.steps.some((step) => step.kind === 'choose' && step.situation === 'apply');
        if (interactive.length < 2 || !hasApply) {
          context.addIssue({
            code: 'custom',
            path: ['steps'],
            message:
              'A band-9-12 or older stepped lesson needs a second question that uses the idea in a new situation (situation: "apply")',
          });
        }
      }
      return;
    }

    if (item.demo === undefined) {
      context.addIssue({ code: 'invalid_type', expected: 'string', path: ['demo'], message: 'Required' });
    }
    if (item.practice === undefined) {
      context.addIssue({ code: 'invalid_type', expected: 'string', path: ['practice'], message: 'Required' });
    }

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
      if (item.whyWrong !== undefined) {
        for (const index of Object.keys(item.whyWrong)) {
          const num = Number(index);
          if (num >= item.choices.length) {
            context.addIssue({
              code: 'custom',
              path: ['whyWrong', index],
              message: 'whyWrong index must refer to an available choice',
            });
          } else if (num === item.answer) {
            context.addIssue({
              code: 'custom',
              path: ['whyWrong', index],
              message: 'The right answer must not carry a whyWrong line',
            });
          }
        }
      }
    }
  });

export const topicSchema = z
  .strictObject({
    id: z.enum(TOPIC_IDS),
    title: text,
    icon,
    lessons: z.array(lesson),
  })
  .refine(({ lessons }) => CORE_BANDS.every((band) => lessons.some((item) => item.band === band)), {
    path: ['lessons'],
    error: 'Every core age band needs a lesson',
  })
  .superRefine((section, context) => {
    const ids = new Set<string>([section.id]);
    section.lessons.forEach((item, j) => {
      if (ids.has(item.id)) {
        context.addIssue({
          code: 'custom',
          path: ['lessons', j, 'id'],
          message: `Duplicate curriculum ID "${item.id}"`,
        });
      }
      ids.add(item.id);
    });
  });

export type RawTopic = z.infer<typeof topicSchema>;
export type RawTopicInput = z.input<typeof topicSchema>;

export const catalogSchema = z
  .array(topicSchema)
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
