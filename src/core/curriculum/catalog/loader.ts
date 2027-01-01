import type { TopicId } from '../topicIds.ts';
import { assembleCatalog, buildTopic, type Topic, type TopicSourceModule } from './buildTopic.ts';

const topicLoaders = import.meta.glob<TopicSourceModule>('./topics/*/strings.ts');

let catalogPromise: Promise<readonly Topic[]> | null = null;
let cachedCatalog: readonly Topic[] | null = null;
const topicCache = new Map<TopicId, Promise<Topic>>();

/** Lazy-loads the full Field Guide catalog via Vite's file-convention glob, caching the result. */
export function loadCatalog(): Promise<readonly Topic[]> {
  if (cachedCatalog !== null) return Promise.resolve(cachedCatalog);
  if (catalogPromise === null) {
    catalogPromise = Promise.all(Object.values(topicLoaders).map((load) => load())).then((sources) => {
      const assembled = assembleCatalog(sources);
      cachedCatalog = assembled;
      return assembled;
    });
  }
  return catalogPromise;
}

/** Lazy-loads one topic file by ID without loading the other 17 topics. */
export function loadTopic(id: TopicId): Promise<Topic> {
  if (cachedCatalog !== null) {
    const found = cachedCatalog.find((topic) => topic.id === id);
    if (found !== undefined) return Promise.resolve(found);
  }
  const existing = topicCache.get(id);
  if (existing !== undefined) return existing;
  const match = Object.entries(topicLoaders).find(([file]) => file.endsWith(`/topics/${id}/strings.ts`));
  if (match === undefined) {
    return Promise.reject(new Error(`No curriculum topic file found for "${id}".`));
  }
  const promise = match[1]().then((source) => buildTopic(source.topic, source.strings));
  topicCache.set(id, promise);
  return promise;
}

/** Returns the cached catalog when already loaded, or null before `loadCatalog()` finishes. */
export function getCachedCatalog(): readonly Topic[] | null {
  return cachedCatalog;
}

/** Resets the in-memory lazy cache (for tests). */
export function resetCatalogCache(): void {
  catalogPromise = null;
  cachedCatalog = null;
  topicCache.clear();
}
