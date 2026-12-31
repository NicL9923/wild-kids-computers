/** The Field Guide's screens. Every other file imports these constants. */
export const GUIDE_PATH = '/guide';
export const GUIDE_TOPIC_ROUTE = '/guide/$topicId';
export const GUIDE_LESSON_ROUTE = '/guide/$topicId/$lessonId';

/** Direct address for one topic. */
export function GUIDE_TOPIC_PATH(topicId: string): string {
  return `/guide/${topicId}`;
}

/** Direct address for one lesson inside a topic. */
export function GUIDE_LESSON_PATH(topicId: string, lessonId: string): string {
  return `/guide/${topicId}/${lessonId}`;
}
