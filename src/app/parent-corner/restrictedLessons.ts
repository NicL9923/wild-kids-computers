import { BANDS, isBandAtLeast, type Band } from '../../core/bands.ts';
import {
  modules as defaultTopics,
  type Lesson,
  type LessonStep,
  type Topic,
} from '../../core/curriculum/catalog/index.ts';
import type { TopicId } from '../../core/curriculum/topicIds.ts';
import { t, type StringHandle } from '../../core/strings/defineStrings.ts';

/** One parent-opened Field Guide lesson prepared for adult review before turning on. */
export interface RestrictedLessonItem {
  readonly id: string;
  readonly topicId: TopicId;
  readonly topicTitle: string;
  readonly title: string;
  readonly restrictedTo: Band;
  readonly paragraphs: readonly string[];
}

function pushUnique(out: string[], handle: StringHandle | undefined): void {
  if (handle === undefined) return;
  const text = t(handle).trim();
  if (text !== '' && out.at(-1) !== text) out.push(text);
}

function collectStepText(step: LessonStep, out: string[]): void {
  switch (step.kind) {
    case 'say':
      pushUnique(out, step.text);
      return;
    case 'show':
      pushUnique(out, step.text);
      for (const visual of step.visuals) pushUnique(out, visual.label);
      return;
    case 'predict':
      pushUnique(out, step.prompt);
      for (const choice of step.choices) pushUnique(out, choice.label);
      pushUnique(out, step.reveal);
      return;
    case 'choose':
      pushUnique(out, step.prompt);
      for (const choice of step.choices) {
        pushUnique(out, choice.label);
        pushUnique(out, choice.whyWrong);
      }
      pushUnique(out, step.because);
      return;
    case 'sort':
      pushUnique(out, step.prompt);
      for (const group of step.groups) pushUnique(out, group.label);
      for (const item of step.items) {
        pushUnique(out, item.label);
        pushUnique(out, item.whyWrong);
      }
      pushUnique(out, step.because);
      return;
    case 'order':
      pushUnique(out, step.prompt);
      for (const item of step.items) pushUnique(out, item.label);
      pushUnique(out, step.because);
      return;
    case 'place':
      pushUnique(out, step.prompt);
      for (const item of step.items) {
        pushUnique(out, item.label);
        pushUnique(out, item.whyWrong);
      }
      for (const target of step.targets) pushUnique(out, target.label);
      pushUnique(out, step.because);
      return;
    case 'match':
      pushUnique(out, step.prompt);
      for (const pair of step.pairs) {
        pushUnique(out, pair.leftLabel);
        pushUnique(out, pair.rightLabel);
        pushUnique(out, pair.whyWrong);
      }
      pushUnique(out, step.because);
      return;
    case 'try':
      pushUnique(out, step.text);
      pushUnique(out, step.because);
      return;
  }
}

/** Extracts every spoken text block of a Field Guide lesson in order so an adult can read it in full. */
export function extractLessonFullText(lesson: Lesson): string[] {
  const out: string[] = [];
  if (lesson.steps !== undefined) {
    for (const step of lesson.steps) collectStepText(step, out);
    pushUnique(out, lesson.because);
  } else if (lesson.doIt !== undefined) {
    pushUnique(out, lesson.demo);
    pushUnique(out, lesson.doIt.prompt);
    switch (lesson.doIt.kind) {
      case 'place':
        for (const item of lesson.doIt.items) {
          pushUnique(out, item.label);
          pushUnique(out, item.whyWrong);
        }
        for (const target of lesson.doIt.targets) pushUnique(out, target.label);
        break;
      case 'order':
        for (const item of lesson.doIt.items) pushUnique(out, item.label);
        break;
      case 'split':
        pushUnique(out, lesson.doIt.itemLabel);
        for (const target of lesson.doIt.targets) pushUnique(out, target.label);
        break;
    }
    pushUnique(out, lesson.because);
  } else {
    pushUnique(out, lesson.demo);
    pushUnique(out, lesson.question);
    for (const choice of lesson.choices) {
      pushUnique(out, choice.label);
      pushUnique(out, choice.whyWrong);
    }
    pushUnique(out, lesson.because);
  }
  pushUnique(out, lesson.practice);
  if (lesson.project !== undefined) {
    for (const sitting of lesson.project.sittings) {
      pushUnique(out, sitting.title);
      pushUnique(out, sitting.prompt);
    }
    pushUnique(out, lesson.project.improve);
  }
  return out;
}

/** Lists all Field Guide lessons that require a parent to read and open them per child. */
export function parentOpenedLessons(topics: readonly Topic[] = defaultTopics): RestrictedLessonItem[] {
  const items: RestrictedLessonItem[] = [];
  for (const topic of topics) {
    const topicTitle = t(topic.title);
    for (const lesson of topic.lessons) {
      if (lesson.parentOpens !== true) continue;
      items.push({
        id: lesson.id,
        topicId: topic.id,
        topicTitle,
        title: t(lesson.title),
        restrictedTo: lesson.restrictedTo ?? 'band-9-12',
        paragraphs: extractLessonFullText(lesson),
      });
    }
  }
  return items;
}

/** Youngest band from which any listed parent-opened lesson becomes eligible. */
export function youngestOpeningBand(lessons: readonly RestrictedLessonItem[]): Band {
  let youngest: Band = 'band-9-12';
  let found = false;
  for (const lesson of lessons) {
    if (!found || BANDS.indexOf(lesson.restrictedTo) < BANDS.indexOf(youngest)) {
      youngest = lesson.restrictedTo;
      found = true;
    }
  }
  return youngest;
}

/** True when `band` is old enough to turn on `lesson`. */
export function isEligibleForRestrictedLesson(lesson: Pick<RestrictedLessonItem, 'restrictedTo'>, band: Band): boolean {
  return isBandAtLeast(band, lesson.restrictedTo);
}

/** Returns the updated sorted `openedRestricted` list after turning one lesson on or off. */
export function toggleRestrictedLesson(currentOpened: readonly string[], lessonId: string, open: boolean): string[] {
  const set = new Set(currentOpened);
  if (open) set.add(lessonId);
  else set.delete(lessonId);
  return [...set].toSorted();
}
