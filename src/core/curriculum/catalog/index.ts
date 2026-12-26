import type { Band } from '../../bands.ts';
import type { SpokenHandle } from '../../strings/defineStrings.ts';
import type { TopicId } from '../topicIds.ts';
import type { CatalogIconId } from './icons.ts';
import type { PaintGuide } from './schema.ts';
import { strings, topics } from './strings.ts';

export interface Lesson {
  readonly id: string;
  readonly band: Band;
  readonly title: SpokenHandle;
  readonly demoIcon: CatalogIconId;
  readonly demo: SpokenHandle;
  readonly question: SpokenHandle;
  readonly choices: readonly { readonly label: SpokenHandle; readonly icon: CatalogIconId }[];
  /** Zero-based index into choices. */
  readonly answer: number;
  readonly because: SpokenHandle;
  readonly practice: SpokenHandle;
  readonly paint?: PaintGuide;
  readonly activityId?: string;
}

export interface Topic {
  readonly id: TopicId;
  readonly title: SpokenHandle;
  readonly icon: CatalogIconId;
  readonly lessons: readonly Lesson[];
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
  lessons: lessons.map((lesson) => ({
    id: lesson.id,
    band: lesson.band,
    title: spoken(lesson.id),
    demoIcon: lesson.demoIcon,
    demo: spoken(`${lesson.id}_demo`),
    question: spoken(`${lesson.id}_question`),
    choices: lesson.choices.map(([picture], index) => ({
      icon: picture,
      label: spoken(`${lesson.id}_${index}`),
    })),
    answer: lesson.answer,
    because: spoken(`${lesson.id}_because`),
    practice: spoken(`${lesson.id}_practice`),
    ...(lesson.paint !== undefined ? { paint: lesson.paint } : {}),
    ...(lesson.activityId !== undefined ? { activityId: lesson.activityId } : {}),
  })),
}));
