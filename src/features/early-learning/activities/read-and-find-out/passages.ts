/**
 * The passages of each difficulty, 1 first: facts said in one sentence, then answers that join
 * two sentences, then reasons why, then working out what follows, then longer 70 to 100 word
 * passages with two questions (main idea and word meaning in context). Their words are in
 * strings.ts.
 */
export const PASSAGES = [
  ['octopus', 'wright', 'seahorse', 'camel', 'owl', 'hummingbird', 'kangaroo'],
  ['bee', 'ant', 'penguin', 'butterfly', 'otter', 'frog', 'elephant'],
  ['venus', 'moon', 'salt', 'lightning', 'polarbear', 'bat', 'snow'],
  ['treerings', 'redspot', 'venusday', 'whales', 'magnet', 'plants', 'rainbow'],
  ['file', 'password', 'mouse', 'pixels', 'touchscreen', 'keyboard'],
  ['packets', 'binary', 'compression', 'gps', 'tides', 'honeycomb'],
] as const;

export type PassageId = (typeof PASSAGES)[number][number];

/** Passages in levels 5 and 6 have four sentences and two questions (main idea and word meaning). */
export const TWO_QUESTION_PASSAGES: ReadonlySet<PassageId> = new Set([...PASSAGES[4], ...PASSAGES[5]]);
