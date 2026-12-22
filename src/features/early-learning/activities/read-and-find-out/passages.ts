/**
 * The passages of each difficulty, 1 first: facts said in one sentence, then answers that join
 * two sentences, then reasons why, then working out what follows. Their words are in strings.ts.
 */
export const PASSAGES = [
  ['octopus', 'wright', 'seahorse', 'camel', 'owl', 'hummingbird', 'kangaroo'],
  ['bee', 'ant', 'penguin', 'butterfly', 'otter', 'frog', 'elephant'],
  ['venus', 'moon', 'salt', 'lightning', 'polarbear', 'bat', 'snow'],
  ['treerings', 'redspot', 'venusday', 'whales', 'magnet', 'plants', 'rainbow'],
] as const;

export type PassageId = (typeof PASSAGES)[number][number];
