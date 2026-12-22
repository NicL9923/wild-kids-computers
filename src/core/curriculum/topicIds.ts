/**
 * The Field Guide's topics. The set is frozen at these 18; see docs/decisions.md. Anything keyed by
 * topic, such as coloring pages and labs, uses this type, so a misspelled id does not compile.
 */
export const TOPIC_IDS = [
  'anatomy',
  'careers',
  'drawing',
  'coding',
  'geography',
  'space',
  'government',
  'money',
  'music',
  'time',
  'health',
  'practical-life',
  'home-economics',
  'soft-skills',
  'motion',
  'milestones',
  'capstones',
  'life-skills',
] as const;

export type TopicId = (typeof TOPIC_IDS)[number];
