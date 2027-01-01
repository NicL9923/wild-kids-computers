import type { Band } from '../../bands.ts';
import type { ContentRuleId } from '../../strings/contentRules.ts';
import type { SpokenHandle, StringHandle, StringSpec } from '../../strings/defineStrings.ts';
import { TOPIC_IDS, type TopicId } from '../topicIds.ts';
import type { CatalogIconId } from './icons.ts';
import { catalogSchema, type PaintGuide, type ProjectTool, type RawLessonStep, type RawTopic } from './schema.ts';

interface DoItPlaceItem {
  readonly id: string;
  readonly icon: CatalogIconId;
  readonly label: SpokenHandle;
  readonly fits: readonly string[];
  readonly whyWrong?: SpokenHandle;
}

export interface BoardArea {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface DoItPlaceTarget {
  readonly id: string;
  readonly icon: CatalogIconId;
  readonly label: SpokenHandle;
  readonly capacity: number;
  readonly area?: BoardArea;
}

interface DoItOrderItem {
  readonly id: string;
  readonly icon: CatalogIconId;
  readonly label: SpokenHandle;
}

interface DoItSplitTarget {
  readonly id: string;
  readonly icon: CatalogIconId;
  readonly label: SpokenHandle;
  readonly count: number;
}

export type DoIt =
  | {
      readonly kind: 'place';
      readonly prompt: SpokenHandle;
      readonly items: readonly DoItPlaceItem[];
      readonly targets: readonly DoItPlaceTarget[];
    }
  | {
      readonly kind: 'order';
      readonly prompt: SpokenHandle;
      readonly items: readonly DoItOrderItem[];
    }
  | {
      readonly kind: 'split';
      readonly prompt: SpokenHandle;
      readonly total: number;
      readonly itemIcon: CatalogIconId;
      readonly itemLabel: SpokenHandle;
      readonly targets: readonly DoItSplitTarget[];
    };

interface LessonChoice {
  readonly label: SpokenHandle;
  readonly icon: CatalogIconId;
  readonly whyWrong?: SpokenHandle;
}

interface ProjectSitting {
  readonly id: string;
  readonly title: SpokenHandle;
  readonly prompt: SpokenHandle;
  readonly tool?: ProjectTool;
  readonly paint?: PaintGuide;
}

export interface ProjectSpec {
  readonly tool: ProjectTool;
  readonly paint?: PaintGuide;
  readonly sittings: readonly ProjectSitting[];
  readonly improve: SpokenHandle;
}

export type LessonStep =
  | {
      readonly kind: 'say';
      readonly icon: CatalogIconId;
      readonly text: SpokenHandle;
      readonly role?: 'intro' | 'why' | 'explain';
    }
  | {
      readonly kind: 'show';
      readonly text: SpokenHandle;
      readonly visuals: readonly { readonly icon: CatalogIconId; readonly label: SpokenHandle }[];
    }
  | {
      readonly kind: 'predict';
      readonly prompt: SpokenHandle;
      readonly choices: readonly { readonly icon: CatalogIconId; readonly label: SpokenHandle }[];
      readonly revealIcon: CatalogIconId;
      readonly reveal: SpokenHandle;
    }
  | {
      readonly kind: 'choose';
      readonly prompt: SpokenHandle;
      readonly choices: readonly LessonChoice[];
      readonly answer: number;
      readonly because: SpokenHandle;
      readonly situation?: 'check' | 'apply';
    }
  | {
      readonly kind: 'sort';
      readonly prompt: SpokenHandle;
      readonly groups: readonly { readonly id: string; readonly icon: CatalogIconId; readonly label: SpokenHandle }[];
      readonly items: readonly {
        readonly id: string;
        readonly icon: CatalogIconId;
        readonly label: SpokenHandle;
        readonly group: string;
        readonly whyWrong?: SpokenHandle;
      }[];
      readonly because: SpokenHandle;
    }
  | {
      readonly kind: 'order';
      readonly prompt: SpokenHandle;
      readonly items: readonly DoItOrderItem[];
      readonly because: SpokenHandle;
    }
  | {
      readonly kind: 'place';
      readonly prompt: SpokenHandle;
      readonly board?: CatalogIconId;
      readonly items: readonly DoItPlaceItem[];
      readonly targets: readonly DoItPlaceTarget[];
      readonly because: SpokenHandle;
    }
  | {
      readonly kind: 'match';
      readonly prompt: SpokenHandle;
      readonly pairs: readonly {
        readonly id: string;
        readonly leftIcon: CatalogIconId;
        readonly leftLabel: SpokenHandle;
        readonly rightIcon: CatalogIconId;
        readonly rightLabel: SpokenHandle;
        readonly whyWrong?: SpokenHandle;
      }[];
      readonly because: SpokenHandle;
    }
  | {
      readonly kind: 'try';
      readonly icon?: CatalogIconId;
      readonly text: SpokenHandle;
      readonly because?: SpokenHandle;
    };

interface LessonBase {
  readonly id: string;
  readonly band: Band;
  readonly title: SpokenHandle;
  readonly demoIcon: CatalogIconId;
  readonly because: SpokenHandle;
  readonly practice: SpokenHandle;
  readonly paint?: PaintGuide;
  readonly activityId?: string;
  readonly project?: ProjectSpec;
  readonly restrictedTo?: Band;
  readonly parentOpens?: boolean;
}

export interface ChoiceLesson extends LessonBase {
  readonly demo: SpokenHandle;
  readonly question: SpokenHandle;
  readonly choices: readonly LessonChoice[];
  /** Zero-based index into choices. */
  readonly answer: number;
  readonly doIt?: undefined;
  readonly steps?: undefined;
}

export interface DoItLesson extends LessonBase {
  readonly demo: SpokenHandle;
  readonly doIt: DoIt;
  readonly question?: undefined;
  readonly choices?: undefined;
  readonly answer?: undefined;
  readonly steps?: undefined;
}

export interface SteppedLesson extends LessonBase {
  readonly steps: readonly LessonStep[];
  readonly demo?: undefined;
  readonly doIt?: undefined;
  readonly question?: undefined;
  readonly choices?: undefined;
  readonly answer?: undefined;
}

export type Lesson = ChoiceLesson | DoItLesson | SteppedLesson;

export interface Topic {
  readonly id: TopicId;
  readonly title: SpokenHandle;
  readonly icon: CatalogIconId;
  readonly lessons: readonly Lesson[];
}

/** One choice question extracted from any lesson (for warm-up or checks). */
export interface WarmupQuestion {
  readonly prompt: SpokenHandle;
  readonly choices: readonly LessonChoice[];
  readonly answer: number;
  readonly because: SpokenHandle;
  readonly clue: SpokenHandle;
}

/** Returns a single choice question from a lesson for a warm-up, or null if the lesson has none. */
export function warmupQuestionFor(lesson: Lesson): WarmupQuestion | null {
  if (lesson.steps !== undefined) {
    const choose = lesson.steps.find((step): step is Extract<LessonStep, { kind: 'choose' }> => step.kind === 'choose');
    if (choose === undefined) return null;
    const firstNarration = lesson.steps.find(
      (step): step is Extract<LessonStep, { kind: 'say' | 'show' }> => step.kind === 'say' || step.kind === 'show',
    );
    return {
      prompt: choose.prompt,
      choices: choose.choices,
      answer: choose.answer,
      because: choose.because,
      clue: firstNarration?.text ?? lesson.because,
    };
  }
  if (lesson.doIt !== undefined) return null;
  return {
    prompt: lesson.question,
    choices: lesson.choices,
    answer: lesson.answer,
    because: lesson.because,
    clue: lesson.demo,
  };
}

/** Up to three icons representing a lesson on its topic tile. */
export function lessonPreviewIcons(lesson: Lesson): readonly CatalogIconId[] {
  if (lesson.steps !== undefined) {
    const seen = new Set<CatalogIconId>();
    const out: CatalogIconId[] = [];
    const add = (iconId: CatalogIconId) => {
      if (!seen.has(iconId) && out.length < 3) {
        seen.add(iconId);
        out.push(iconId);
      }
    };
    for (const step of lesson.steps) {
      switch (step.kind) {
        case 'show':
          for (const visual of step.visuals) add(visual.icon);
          break;
        case 'choose':
          for (const choice of step.choices) add(choice.icon);
          break;
        case 'sort':
          for (const group of step.groups) add(group.icon);
          for (const item of step.items) add(item.icon);
          break;
        case 'order':
        case 'place':
          for (const item of step.items) add(item.icon);
          break;
        case 'match':
          for (const pair of step.pairs) add(pair.leftIcon);
          break;
        case 'predict':
          for (const choice of step.choices) add(choice.icon);
          break;
        case 'say':
          add(step.icon);
          break;
        case 'try':
          if (step.icon !== undefined) add(step.icon);
          break;
      }
      if (out.length === 3) break;
    }
    if (out.length === 0) out.push(lesson.demoIcon);
    return out;
  }
  if (lesson.doIt === undefined) return lesson.choices.map((choice) => choice.icon);
  switch (lesson.doIt.kind) {
    case 'place':
    case 'order': {
      const seen = new Set<CatalogIconId>();
      const out: CatalogIconId[] = [];
      for (const item of lesson.doIt.items) {
        if (!seen.has(item.icon)) {
          seen.add(item.icon);
          out.push(item.icon);
        }
        if (out.length === 3) break;
      }
      return out;
    }
    case 'split': {
      const icons: CatalogIconId[] = lesson.doIt.targets.slice(0, 3).map((target) => target.icon);
      if (icons.length < 3 && !icons.includes(lesson.doIt.itemIcon)) icons.push(lesson.doIt.itemIcon);
      return icons;
    }
  }
}

/** One picture summarizing what the child completed on the practice screen. */
export function lessonResultIcon(lesson: Lesson): CatalogIconId {
  if (lesson.steps !== undefined) {
    const lastTry = lesson.steps.at(-1);
    if (lastTry?.kind === 'try' && lastTry.icon !== undefined) return lastTry.icon;
    const choose = lesson.steps
      .toReversed()
      .find((step): step is Extract<LessonStep, { kind: 'choose' }> => step.kind === 'choose');
    if (choose !== undefined) return choose.choices[choose.answer]?.icon ?? lesson.demoIcon;
    return lesson.demoIcon;
  }
  if (lesson.doIt === undefined) return lesson.choices[lesson.answer]?.icon ?? lesson.demoIcon;
  switch (lesson.doIt.kind) {
    case 'place':
      return lesson.doIt.items[0]?.icon ?? lesson.demoIcon;
    case 'order':
      return lesson.doIt.items.at(-1)?.icon ?? lesson.demoIcon;
    case 'split':
      return lesson.doIt.itemIcon;
  }
}

function spec(text: string, allow?: readonly ContentRuleId[]): StringSpec {
  return allow ? { text, allow } : { text };
}

function stepSpecs(
  lessonId: string,
  index: number,
  step: RawLessonStep,
  stepAllows: Readonly<Record<string, readonly ContentRuleId[]>> | undefined,
  specs: Record<string, StringSpec>,
): void {
  const prefix = `${lessonId}_s${index}`;
  const allowFor = (suffix: string) => stepAllows?.[`s${index}_${suffix}`];
  switch (step.kind) {
    case 'say':
      specs[`${prefix}_text`] = spec(step.text, allowFor('text'));
      break;
    case 'show':
      specs[`${prefix}_text`] = spec(step.text, allowFor('text'));
      step.visuals.forEach((visual, v) => {
        specs[`${prefix}_v${v}`] = spec(visual.label, allowFor(`v${v}`));
      });
      break;
    case 'predict':
      specs[`${prefix}_prompt`] = spec(step.prompt, allowFor('prompt'));
      step.choices.forEach(([, label], c) => {
        specs[`${prefix}_c${c}`] = spec(label, allowFor(`c${c}`));
      });
      specs[`${prefix}_reveal`] = spec(step.reveal, allowFor('reveal'));
      break;
    case 'choose':
      specs[`${prefix}_prompt`] = spec(step.prompt, allowFor('prompt'));
      specs[`${prefix}_because`] = spec(step.because, allowFor('because'));
      step.choices.forEach((choice, c) => {
        specs[`${prefix}_c${c}`] = spec(choice.label, allowFor(`c${c}`));
        if (choice.whyWrong !== undefined) {
          specs[`${prefix}_w${c}`] = spec(choice.whyWrong, allowFor(`w${c}`));
        }
      });
      break;
    case 'sort':
      specs[`${prefix}_prompt`] = spec(step.prompt, allowFor('prompt'));
      specs[`${prefix}_because`] = spec(step.because, allowFor('because'));
      for (const group of step.groups) {
        specs[`${prefix}_group_${group.id}`] = spec(group.label, allowFor(`group_${group.id}`));
      }
      for (const item of step.items) {
        specs[`${prefix}_item_${item.id}`] = spec(item.label, allowFor(`item_${item.id}`));
        if (item.whyWrong !== undefined) {
          specs[`${prefix}_why_${item.id}`] = spec(item.whyWrong, allowFor(`why_${item.id}`));
        }
      }
      break;
    case 'order':
      specs[`${prefix}_prompt`] = spec(step.prompt, allowFor('prompt'));
      specs[`${prefix}_because`] = spec(step.because, allowFor('because'));
      for (const item of step.items) {
        specs[`${prefix}_item_${item.id}`] = spec(item.label, allowFor(`item_${item.id}`));
      }
      break;
    case 'place':
      specs[`${prefix}_prompt`] = spec(step.prompt, allowFor('prompt'));
      specs[`${prefix}_because`] = spec(step.because, allowFor('because'));
      for (const item of step.items) {
        specs[`${prefix}_item_${item.id}`] = spec(item.label, allowFor(`item_${item.id}`));
        if (item.whyWrong !== undefined) {
          specs[`${prefix}_why_${item.id}`] = spec(item.whyWrong, allowFor(`why_${item.id}`));
        }
      }
      for (const target of step.targets) {
        specs[`${prefix}_target_${target.id}`] = spec(target.label, allowFor(`target_${target.id}`));
      }
      break;
    case 'match':
      specs[`${prefix}_prompt`] = spec(step.prompt, allowFor('prompt'));
      specs[`${prefix}_because`] = spec(step.because, allowFor('because'));
      for (const pair of step.pairs) {
        specs[`${prefix}_left_${pair.id}`] = spec(pair.leftLabel, allowFor(`left_${pair.id}`));
        specs[`${prefix}_right_${pair.id}`] = spec(pair.rightLabel, allowFor(`right_${pair.id}`));
        if (pair.whyWrong !== undefined) {
          specs[`${prefix}_why_${pair.id}`] = spec(pair.whyWrong, allowFor(`why_${pair.id}`));
        }
      }
      break;
    case 'try':
      specs[`${prefix}_text`] = spec(step.text, allowFor('text'));
      if (step.because !== undefined) {
        specs[`${prefix}_because`] = spec(step.because, allowFor('because'));
      }
      break;
  }
}

/**
 * Flattens one topic's copy for `defineStrings`. Every existing lesson keeps its exact string key
 * and spoken text so voice clip hashes never change.
 */
export function topicStringSpecs(topic: RawTopic): Record<string, StringSpec> {
  const specs: Record<string, StringSpec> = {};
  specs[topic.id] = { text: topic.title };
  for (const lesson of topic.lessons) {
    specs[lesson.id] = spec(lesson.title, lesson.allow?.title);
    specs[`${lesson.id}_because`] = spec(lesson.because, lesson.allow?.because);

    if (lesson.project !== undefined) {
      specs[`${lesson.id}_proj_improve`] = spec(lesson.project.improve);
      for (const sitting of lesson.project.sittings) {
        specs[`${lesson.id}_proj_${sitting.id}_title`] = spec(sitting.title);
        specs[`${lesson.id}_proj_${sitting.id}_prompt`] = spec(sitting.prompt);
      }
    }

    if (lesson.steps !== undefined) {
      if (lesson.practice !== undefined) {
        specs[`${lesson.id}_practice`] = spec(lesson.practice, lesson.allow?.practice);
      }
      lesson.steps.forEach((step, index) => {
        stepSpecs(lesson.id, index, step, lesson.allow?.steps, specs);
      });
      continue;
    }

    if (lesson.demo !== undefined) specs[`${lesson.id}_demo`] = spec(lesson.demo, lesson.allow?.demo);
    if (lesson.practice !== undefined) specs[`${lesson.id}_practice`] = spec(lesson.practice, lesson.allow?.practice);

    if (lesson.doIt !== undefined) {
      specs[`${lesson.id}_do_prompt`] = spec(lesson.doIt.prompt);
      if (lesson.doIt.kind === 'split') {
        specs[`${lesson.id}_do_unit`] = spec(lesson.doIt.itemLabel);
        for (const target of lesson.doIt.targets) {
          specs[`${lesson.id}_do_target_${target.id}`] = spec(target.label);
        }
      } else if (lesson.doIt.kind === 'place') {
        for (const item of lesson.doIt.items) {
          specs[`${lesson.id}_do_item_${item.id}`] = spec(item.label);
          if (item.whyWrong !== undefined) {
            specs[`${lesson.id}_do_why_${item.id}`] = spec(item.whyWrong);
          }
        }
        for (const target of lesson.doIt.targets) {
          specs[`${lesson.id}_do_target_${target.id}`] = spec(target.label);
        }
      } else {
        for (const item of lesson.doIt.items) {
          specs[`${lesson.id}_do_item_${item.id}`] = spec(item.label);
        }
      }
      continue;
    }

    if (lesson.question !== undefined && lesson.choices !== undefined) {
      specs[`${lesson.id}_question`] = spec(lesson.question, lesson.allow?.question);
      lesson.choices.forEach(([, text], index) => {
        specs[`${lesson.id}_${index}`] = spec(text, lesson.allow?.choices?.[String(index)]);
        const wrong = lesson.whyWrong?.[String(index)];
        if (wrong !== undefined) specs[`${lesson.id}_why_${index}`] = spec(wrong);
      });
    }
  }
  return specs;
}

function spokenFrom(strings: Readonly<Record<string, StringHandle>>, key: string): SpokenHandle {
  const handle = strings[key];
  if (handle?.kind !== 'spoken') throw new Error(`Missing spoken curriculum string "${key}".`);
  return handle;
}

function buildStep(
  lessonId: string,
  index: number,
  step: RawLessonStep,
  strings: Readonly<Record<string, StringHandle>>,
): LessonStep {
  const prefix = `${lessonId}_s${index}`;
  const spoken = (key: string) => spokenFrom(strings, key);
  switch (step.kind) {
    case 'say':
      return {
        kind: 'say',
        icon: step.icon,
        text: spoken(`${prefix}_text`),
        ...(step.role !== undefined ? { role: step.role } : {}),
      };
    case 'show':
      return {
        kind: 'show',
        text: spoken(`${prefix}_text`),
        visuals: step.visuals.map((visual, v) => ({
          icon: visual.icon,
          label: spoken(`${prefix}_v${v}`),
        })),
      };
    case 'predict':
      return {
        kind: 'predict',
        prompt: spoken(`${prefix}_prompt`),
        choices: step.choices.map(([picture], c) => ({
          icon: picture,
          label: spoken(`${prefix}_c${c}`),
        })),
        revealIcon: step.revealIcon,
        reveal: spoken(`${prefix}_reveal`),
      };
    case 'choose':
      return {
        kind: 'choose',
        prompt: spoken(`${prefix}_prompt`),
        choices: step.choices.map((choice, c) => ({
          icon: choice.icon,
          label: spoken(`${prefix}_c${c}`),
          ...(choice.whyWrong !== undefined ? { whyWrong: spoken(`${prefix}_w${c}`) } : {}),
        })),
        answer: step.answer,
        because: spoken(`${prefix}_because`),
        ...(step.situation !== undefined ? { situation: step.situation } : {}),
      };
    case 'sort':
      return {
        kind: 'sort',
        prompt: spoken(`${prefix}_prompt`),
        groups: step.groups.map((group) => ({
          id: group.id,
          icon: group.icon,
          label: spoken(`${prefix}_group_${group.id}`),
        })),
        items: step.items.map((item) => ({
          id: item.id,
          icon: item.icon,
          label: spoken(`${prefix}_item_${item.id}`),
          group: item.group,
          ...(item.whyWrong !== undefined ? { whyWrong: spoken(`${prefix}_why_${item.id}`) } : {}),
        })),
        because: spoken(`${prefix}_because`),
      };
    case 'order':
      return {
        kind: 'order',
        prompt: spoken(`${prefix}_prompt`),
        items: step.items.map((item) => ({
          id: item.id,
          icon: item.icon,
          label: spoken(`${prefix}_item_${item.id}`),
        })),
        because: spoken(`${prefix}_because`),
      };
    case 'place':
      return {
        kind: 'place',
        prompt: spoken(`${prefix}_prompt`),
        ...(step.board !== undefined ? { board: step.board } : {}),
        items: step.items.map((item) => ({
          id: item.id,
          icon: item.icon,
          label: spoken(`${prefix}_item_${item.id}`),
          fits: item.fits,
          ...(item.whyWrong !== undefined ? { whyWrong: spoken(`${prefix}_why_${item.id}`) } : {}),
        })),
        targets: step.targets.map((target) => ({
          id: target.id,
          icon: target.icon,
          label: spoken(`${prefix}_target_${target.id}`),
          capacity: target.capacity,
          ...(target.area !== undefined ? { area: target.area } : {}),
        })),
        because: spoken(`${prefix}_because`),
      };
    case 'match':
      return {
        kind: 'match',
        prompt: spoken(`${prefix}_prompt`),
        pairs: step.pairs.map((pair) => ({
          id: pair.id,
          leftIcon: pair.leftIcon,
          leftLabel: spoken(`${prefix}_left_${pair.id}`),
          rightIcon: pair.rightIcon,
          rightLabel: spoken(`${prefix}_right_${pair.id}`),
          ...(pair.whyWrong !== undefined ? { whyWrong: spoken(`${prefix}_why_${pair.id}`) } : {}),
        })),
        because: spoken(`${prefix}_because`),
      };
    case 'try':
      return {
        kind: 'try',
        ...(step.icon !== undefined ? { icon: step.icon } : {}),
        text: spoken(`${prefix}_text`),
        ...(step.because !== undefined ? { because: spoken(`${prefix}_because`) } : {}),
      };
  }
}

export interface TopicSourceModule {
  readonly topic: RawTopic;
  readonly strings: Readonly<Record<string, StringHandle>>;
}

const topicOrder = new Map<TopicId, number>(TOPIC_IDS.map((id, index) => [id, index]));

/** Assembles and validates discovered topic modules in canonical TOPIC_IDS order. */
export function assembleCatalog(sources: readonly TopicSourceModule[]): readonly Topic[] {
  const ordered = [...sources].toSorted(
    (a, b) => (topicOrder.get(a.topic.id) ?? 999) - (topicOrder.get(b.topic.id) ?? 999),
  );
  catalogSchema.parse(ordered.map((source) => source.topic));
  return ordered.map((source) => buildTopic(source.topic, source.strings));
}
export function buildTopic(raw: RawTopic, strings: Readonly<Record<string, StringHandle>>): Topic {
  const spoken = (key: string) => spokenFrom(strings, key);
  return {
    id: raw.id,
    icon: raw.icon,
    title: spoken(raw.id),
    lessons: raw.lessons.map((lesson): Lesson => {
      const project: ProjectSpec | undefined =
        lesson.project === undefined
          ? undefined
          : {
              tool: lesson.project.tool,
              ...(lesson.project.paint !== undefined ? { paint: lesson.project.paint } : {}),
              sittings: lesson.project.sittings.map((sitting) => ({
                id: sitting.id,
                title: spoken(`${lesson.id}_proj_${sitting.id}_title`),
                prompt: spoken(`${lesson.id}_proj_${sitting.id}_prompt`),
                ...(sitting.tool !== undefined ? { tool: sitting.tool } : {}),
                ...(sitting.paint !== undefined ? { paint: sitting.paint } : {}),
              })),
              improve: spoken(`${lesson.id}_proj_improve`),
            };

      const shared = {
        id: lesson.id,
        band: lesson.band,
        title: spoken(lesson.id),
        demoIcon: lesson.demoIcon,
        because: spoken(`${lesson.id}_because`),
        ...(lesson.paint !== undefined ? { paint: lesson.paint } : {}),
        ...(lesson.activityId !== undefined ? { activityId: lesson.activityId } : {}),
        ...(project !== undefined ? { project } : {}),
        ...(lesson.restrictedTo !== undefined ? { restrictedTo: lesson.restrictedTo } : {}),
        ...(lesson.parentOpens !== undefined ? { parentOpens: lesson.parentOpens } : {}),
      };

      if (lesson.steps !== undefined) {
        const steps = lesson.steps.map((step, index) => buildStep(lesson.id, index, step, strings));
        const lastTry = steps.at(-1);
        const practice =
          lesson.practice !== undefined
            ? spoken(`${lesson.id}_practice`)
            : lastTry?.kind === 'try'
              ? lastTry.text
              : spoken(`${lesson.id}_because`);
        return {
          ...shared,
          practice,
          steps,
        };
      }

      const base: LessonBase & { readonly demo: SpokenHandle } = {
        ...shared,
        demo: spoken(`${lesson.id}_demo`),
        practice: spoken(`${lesson.id}_practice`),
      };

      if (lesson.doIt !== undefined) {
        const step = lesson.doIt;
        switch (step.kind) {
          case 'place': {
            const doIt: DoIt = {
              kind: 'place',
              prompt: spoken(`${lesson.id}_do_prompt`),
              items: step.items.map((item) => ({
                id: item.id,
                icon: item.icon,
                label: spoken(`${lesson.id}_do_item_${item.id}`),
                fits: item.fits,
                ...(item.whyWrong !== undefined ? { whyWrong: spoken(`${lesson.id}_do_why_${item.id}`) } : {}),
              })),
              targets: step.targets.map((target) => ({
                id: target.id,
                icon: target.icon,
                label: spoken(`${lesson.id}_do_target_${target.id}`),
                capacity: target.capacity,
              })),
            };
            return { ...base, doIt };
          }
          case 'order': {
            const doIt: DoIt = {
              kind: 'order',
              prompt: spoken(`${lesson.id}_do_prompt`),
              items: step.items.map((item) => ({
                id: item.id,
                icon: item.icon,
                label: spoken(`${lesson.id}_do_item_${item.id}`),
              })),
            };
            return { ...base, doIt };
          }
          case 'split': {
            const doIt: DoIt = {
              kind: 'split',
              prompt: spoken(`${lesson.id}_do_prompt`),
              total: step.total,
              itemIcon: step.itemIcon,
              itemLabel: spoken(`${lesson.id}_do_unit`),
              targets: step.targets.map((target) => ({
                id: target.id,
                icon: target.icon,
                label: spoken(`${lesson.id}_do_target_${target.id}`),
                count: target.count,
              })),
            };
            return { ...base, doIt };
          }
        }
      }

      if (lesson.question === undefined || lesson.choices === undefined || lesson.answer === undefined) {
        throw new Error(`Lesson "${lesson.id}" must define steps, doIt, or question/choices/answer.`);
      }
      return {
        ...base,
        question: spoken(`${lesson.id}_question`),
        choices: lesson.choices.map(([picture], index) => ({
          icon: picture,
          label: spoken(`${lesson.id}_${index}`),
          ...(lesson.whyWrong?.[String(index)] !== undefined ? { whyWrong: spoken(`${lesson.id}_why_${index}`) } : {}),
        })),
        answer: lesson.answer,
      };
    }),
  };
}
