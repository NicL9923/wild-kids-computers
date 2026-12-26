import type { Band } from '../../bands.ts';
import type { SpokenHandle } from '../../strings/defineStrings.ts';
import type { TopicId } from '../topicIds.ts';
import type { CatalogIconId } from './icons.ts';
import type { PaintGuide } from './schema.ts';
import { strings, topics } from './strings.ts';

interface DoItPlaceItem {
  readonly id: string;
  readonly icon: CatalogIconId;
  readonly label: SpokenHandle;
  readonly fits: readonly string[];
}

interface DoItPlaceTarget {
  readonly id: string;
  readonly icon: CatalogIconId;
  readonly label: SpokenHandle;
  readonly capacity: number;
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
}

interface LessonBase {
  readonly id: string;
  readonly band: Band;
  readonly title: SpokenHandle;
  readonly demoIcon: CatalogIconId;
  readonly demo: SpokenHandle;
  readonly because: SpokenHandle;
  readonly practice: SpokenHandle;
  readonly paint?: PaintGuide;
  readonly activityId?: string;
}

export interface ChoiceLesson extends LessonBase {
  readonly question: SpokenHandle;
  readonly choices: readonly LessonChoice[];
  /** Zero-based index into choices. */
  readonly answer: number;
  readonly doIt?: undefined;
}

export interface DoItLesson extends LessonBase {
  readonly doIt: DoIt;
  readonly question?: undefined;
  readonly choices?: undefined;
  readonly answer?: undefined;
}

export type Lesson = ChoiceLesson | DoItLesson;

export interface Topic {
  readonly id: TopicId;
  readonly title: SpokenHandle;
  readonly icon: CatalogIconId;
  readonly lessons: readonly Lesson[];
}

/** Up to three icons representing a lesson on its topic tile. */
export function lessonPreviewIcons(lesson: Lesson): readonly CatalogIconId[] {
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

function spoken(key: string): SpokenHandle {
  const handle = strings[key];
  if (handle === undefined) throw new Error(`Missing curriculum string "${key}".`);
  return handle;
}

export const modules: readonly Topic[] = topics.map(({ id, icon, lessons }) => ({
  id,
  icon,
  title: spoken(id),
  lessons: lessons.map((lesson): Lesson => {
    const base: LessonBase = {
      id: lesson.id,
      band: lesson.band,
      title: spoken(lesson.id),
      demoIcon: lesson.demoIcon,
      demo: spoken(`${lesson.id}_demo`),
      because: spoken(`${lesson.id}_because`),
      practice: spoken(`${lesson.id}_practice`),
      ...(lesson.paint !== undefined ? { paint: lesson.paint } : {}),
      ...(lesson.activityId !== undefined ? { activityId: lesson.activityId } : {}),
    };
    if (lesson.doIt !== undefined) {
      const step = lesson.doIt;
      switch (step.kind) {
        case 'place':
          return {
            ...base,
            doIt: {
              kind: 'place',
              prompt: spoken(`${lesson.id}_do_prompt`),
              items: step.items.map((item) => ({
                id: item.id,
                icon: item.icon,
                label: spoken(`${lesson.id}_do_item_${item.id}`),
                fits: item.fits,
              })),
              targets: step.targets.map((target) => ({
                id: target.id,
                icon: target.icon,
                label: spoken(`${lesson.id}_do_target_${target.id}`),
                capacity: target.capacity,
              })),
            },
          };
        case 'order':
          return {
            ...base,
            doIt: {
              kind: 'order',
              prompt: spoken(`${lesson.id}_do_prompt`),
              items: step.items.map((item) => ({
                id: item.id,
                icon: item.icon,
                label: spoken(`${lesson.id}_do_item_${item.id}`),
              })),
            },
          };
        case 'split':
          return {
            ...base,
            doIt: {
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
            },
          };
      }
    }
    if (lesson.question === undefined || lesson.choices === undefined || lesson.answer === undefined) {
      throw new Error(`Lesson "${lesson.id}" must define either doIt or question/choices/answer.`);
    }
    return {
      ...base,
      question: spoken(`${lesson.id}_question`),
      choices: lesson.choices.map(([picture], index) => ({
        icon: picture,
        label: spoken(`${lesson.id}_${index}`),
      })),
      answer: lesson.answer,
    };
  }),
}));
