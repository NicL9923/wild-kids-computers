import { isSafeId } from '../../core/platform/names.ts';

export interface GuideSearch {
  readonly topic?: string;
  readonly lesson?: string;
}

/** Parses optional topic/lesson query parameters on `/guide`. Anything unsafe is dropped. */
export function parseGuideSearch(search: Record<string, unknown>): GuideSearch {
  const topic = search.topic;
  const lesson = search.lesson;
  return {
    ...(isSafeId(topic) ? { topic } : {}),
    ...(isSafeId(lesson) ? { lesson } : {}),
  };
}
