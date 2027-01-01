import type { Reach } from '../activityKit/moduleIds.ts';
import { BANDS, isBandAtLeast, servesBand, type Band } from '../bands.ts';
import type { HiddenModules } from '../storage/schemas.ts';
import { t } from '../strings/defineStrings.ts';
import type { Lesson, Topic } from './catalog/buildTopic.ts';
import { TOPIC_IDS, type TopicId } from './topicIds.ts';

/**
 * Topics that may offer one band up once a child finishes their own band's lessons.
 * Practical, safety, health, money, social, and project topics stay parent-only.
 */
export const GROWABLE_TOPICS: ReadonlySet<TopicId> = new Set<TopicId>([
  'anatomy',
  'careers',
  'drawing',
  'coding',
  'geography',
  'space',
  'government',
  'motion',
  'music',
  'time',
]);

/** The part of a child's hidden modules that the Field Guide reads. */
export type HiddenGuideModules = Readonly<Pick<HiddenModules, 'places' | 'topics'>>;

/** Inputs for the single Field Guide access and restriction gate. */
export interface GuideAccess {
  readonly band: Band;
  /** What a parent hid. Only the guide's own place and its topics matter here. */
  readonly hiddenModules?: HiddenGuideModules;
  /** Lesson IDs a parent explicitly opened for this child. */
  readonly openedRestricted?: readonly string[];
  /** How far lessons may go. `age` never offers the next band. The guide follows the Our world subject. */
  readonly reach?: Reach;
}

/** One band up from `band`, or null at the oldest band. */
export function nextBand(band: Band): Band | null {
  const index = BANDS.indexOf(band);
  return index >= 0 && index + 1 < BANDS.length ? (BANDS[index + 1] ?? null) : null;
}

/** True when a parent hid `topicId` or the whole Field Guide. */
export function isTopicHidden(topicId: TopicId, hiddenModules?: HiddenGuideModules): boolean {
  if (hiddenModules === undefined) return false;
  return hiddenModules.places.includes('field-guide') || hiddenModules.topics.includes(topicId);
}

/** True when `topicId` is open (not hidden). */
export function isTopicVisible(topicId: TopicId, access: Pick<GuideAccess, 'hiddenModules'>): boolean {
  return !isTopicHidden(topicId, access.hiddenModules);
}

/**
 * True when the whole Field Guide counts as hidden: either the place itself is hidden, or
 * every topic is. Imports only `TOPIC_IDS`, never the catalog.
 */
export function isFieldGuideHidden(hiddenModules?: HiddenGuideModules): boolean {
  return TOPIC_IDS.every((topicId) => isTopicHidden(topicId, hiddenModules));
}

/**
 * The single restriction gate every Field Guide reader runs before any other rule:
 * topic list, direct address, search, journal, replay, finished lessons, warm-up,
 * parent notes, and topic completion.
 *
 * `restrictedTo` runs first: moving a child down a band locks the lesson at once,
 * even if a parent had previously opened it. A lesson a parent opens shows only at the age it
 * was made for, so one opened for a younger child does not stay open as the child grows.
 */
export function isLessonAllowed(
  lesson: Pick<Lesson, 'id' | 'band' | 'restrictedTo' | 'parentOpens'>,
  access: Pick<GuideAccess, 'band' | 'openedRestricted'>,
): boolean {
  if (lesson.restrictedTo !== undefined && !isBandAtLeast(access.band, lesson.restrictedTo)) {
    return false;
  }
  if (lesson.parentOpens !== true) return true;
  return servesBand([lesson.band], access.band) && (access.openedRestricted ?? []).includes(lesson.id);
}

/** Topics visible to the child after hidden-module filtering. */
export function visibleTopics(topics: readonly Topic[], access: Pick<GuideAccess, 'hiddenModules'>): readonly Topic[] {
  return topics.filter((topic) => isTopicVisible(topic.id, access));
}

/**
 * Lessons in `topic` that serve the child's own band and pass the restriction gate.
 * Unavailable lessons are excluded, so they never count toward finishing a topic.
 */
function ownBandLessons(topic: Topic, access: GuideAccess): readonly Lesson[] {
  if (!isTopicVisible(topic.id, access)) return [];
  return topic.lessons.filter((lesson) => isLessonAllowed(lesson, access) && servesBand([lesson.band], access.band));
}

/**
 * True when the child has finished every available own-band lesson in `topic`.
 * Unavailable (restricted or unopened) lessons never count toward or block completion.
 */
export function isTopicFinished(topic: Topic, access: GuideAccess, completed: readonly string[]): boolean {
  const own = ownBandLessons(topic, access);
  if (own.length === 0) return false;
  const done = new Set(completed);
  return own.every((lesson) => done.has(lesson.id));
}

/**
 * Lessons shown to the child inside `topic`:
 * - Every allowed lesson serving the child's own band.
 * - When all of those are finished and the topic may grow, next-band lessons are offered
 *   one uncompleted lesson at a time (plus any next-band lessons already finished),
 *   one band up at most, never a restricted or parent-opened lesson.
 */
export function visibleLessonsForTopic(
  topic: Topic,
  access: GuideAccess,
  completed: readonly string[],
): readonly Lesson[] {
  if (!isTopicVisible(topic.id, access)) return [];
  const own = ownBandLessons(topic, access);
  if (own.length === 0) return [];

  const done = new Set(completed);
  if (access.reach === 'age' || !GROWABLE_TOPICS.has(topic.id) || !own.every((lesson) => done.has(lesson.id))) {
    return own;
  }

  const up = nextBand(access.band);
  if (up === null) return own;

  const ownIds = new Set(own.map((lesson) => lesson.id));
  const nextCandidates = topic.lessons.filter(
    (lesson) =>
      lesson.band === up &&
      !ownIds.has(lesson.id) &&
      lesson.restrictedTo === undefined &&
      lesson.parentOpens !== true &&
      isLessonAllowed(lesson, access),
  );

  const grown: Lesson[] = [];
  let offeredOne = false;
  for (const candidate of nextCandidates) {
    if (done.has(candidate.id)) {
      grown.push(candidate);
    } else if (!offeredOne) {
      grown.push(candidate);
      offeredOne = true;
    }
  }
  return [...own, ...grown];
}

/** Direct-address lookup for one topic. Returns null when hidden or unknown. */
export function resolveDirectTopic(
  topics: readonly Topic[],
  topicId: string,
  access: Pick<GuideAccess, 'hiddenModules'>,
): Topic | null {
  return visibleTopics(topics, access).find((topic) => topic.id === topicId) ?? null;
}

/**
 * Direct-address lookup for one lesson. Returns null when the topic is hidden, the lesson is
 * restricted or unopened, or the lesson is not currently offered to the child.
 */
export function resolveDirectLesson(
  topics: readonly Topic[],
  topicId: string,
  lessonId: string,
  access: GuideAccess,
  completed: readonly string[],
): { readonly topic: Topic; readonly lesson: Lesson } | null {
  const topic = resolveDirectTopic(topics, topicId, access);
  if (topic === null) return null;
  const lesson = visibleLessonsForTopic(topic, access, completed).find((entry) => entry.id === lessonId);
  return lesson === undefined ? null : { topic, lesson };
}

/** True when the child may replay `lessonId` (same gate as direct address). */
export function canReplayLesson(
  topics: readonly Topic[],
  lessonId: string,
  access: GuideAccess,
  completed: readonly string[],
): boolean {
  for (const topic of visibleTopics(topics, access)) {
    const allowed = visibleLessonsForTopic(topic, access, completed);
    if (allowed.some((lesson) => lesson.id === lessonId)) return true;
  }
  return false;
}

export interface LessonSearchHit {
  readonly topic: Topic;
  readonly lesson: Lesson;
}

/** Searches only visible topics and lessons currently available to the child. */
export function searchLessons(
  topics: readonly Topic[],
  query: string,
  access: GuideAccess,
  completed: readonly string[],
): readonly LessonSearchHit[] {
  const needle = query.trim().toLowerCase();
  if (needle === '') return [];
  const hits: LessonSearchHit[] = [];
  for (const topic of visibleTopics(topics, access)) {
    const topicTitle = t(topic.title).toLowerCase();
    for (const lesson of visibleLessonsForTopic(topic, access, completed)) {
      const lessonTitle = t(lesson.title).toLowerCase();
      if (lessonTitle.includes(needle) || topicTitle.includes(needle) || lesson.id.includes(needle)) {
        hits.push({ topic, lesson });
      }
    }
  }
  return hits;
}

/** Completed lessons that remain allowed under the current access gate (for ParentNotes and journal readers). */
export function visibleCompletedLessons(
  topics: readonly Topic[],
  completed: readonly string[],
  access: GuideAccess,
): readonly { readonly topic: Topic; readonly lesson: Lesson }[] {
  const done = new Set(completed);
  const result: { readonly topic: Topic; readonly lesson: Lesson }[] = [];
  for (const topic of visibleTopics(topics, access)) {
    for (const lesson of topic.lessons) {
      if (done.has(lesson.id) && isLessonAllowed(lesson, access)) {
        result.push({ topic, lesson });
      }
    }
  }
  return result;
}
