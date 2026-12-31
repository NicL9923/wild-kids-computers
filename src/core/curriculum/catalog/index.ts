import { assembleCatalog, type Topic, type TopicSourceModule } from './buildTopic.ts';

export {
  buildTopic,
  lessonPreviewIcons,
  topicStringSpecs,
  type ChoiceLesson,
  type DoIt,
  type DoItLesson,
  type Lesson,
  type LessonStep,
  type Topic,
  type TopicSourceModule,
} from './buildTopic.ts';
export { getCachedCatalog, loadCatalog, loadTopic, resetCatalogCache } from './loader.ts';

const discovered = import.meta.glob<TopicSourceModule>('./topics/*/strings.ts', { eager: true });

/**
 * Discovered topic modules for synchronous callers (such as journal validation, Overview, and
 * Vitest). UI screens that want lazy loading call `loadCatalog()` or `loadTopic()` from
 * `./loader.ts`.
 */
export const modules: readonly Topic[] = assembleCatalog(Object.values(discovered));
