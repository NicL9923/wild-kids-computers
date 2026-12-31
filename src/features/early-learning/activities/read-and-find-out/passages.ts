import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

/**
 * The passages of each difficulty, 1 first:
 * - Levels 1-2 (band-6-8 and band-9-12): short 3-sentence illustrated science and fact stories
 *   (including 12 NGSS-aligned 6-8 science passages with pictures).
 * - Levels 3-4: reasons why and working out what follows.
 * - Levels 5-6: 70 to 100 word stories with six short sentences and two varied questions each.
 * - Level 7 (past 1 for 9-12): 150 to 210 word texts (story, letter, opinion, science/history)
 *   with three varied questions each (fact, main idea/purpose, word meaning/inference).
 * - Level 8 (past 2 for 9-12): two short texts that disagree, with two questions comparing views.
 */
export const PASSAGES = [
  // Level 1: direct facts + 8 illustrated 6-8 science passages
  [
    'octopus',
    'wright',
    'seahorse',
    'camel',
    'owl',
    'hummingbird',
    'kangaroo',
    'plantneeds',
    'roots',
    'babybirds',
    'shadows',
    'soundshake',
    'pushpull',
    'pollen',
    'seasons',
  ],
  // Level 2: joining two sentences + 4 illustrated 6-8 science passages
  ['bee', 'ant', 'penguin', 'butterfly', 'otter', 'frog', 'elephant', 'melting', 'magnetpull', 'foodchain', 'sunlight'],
  // Level 3: reasons why (top of band-6-8, start of band-9-12)
  ['venus', 'moon', 'salt', 'lightning', 'polarbear', 'bat', 'snow'],
  // Level 4: working out what follows
  ['treerings', 'redspot', 'venusday', 'whales', 'magnet', 'plants', 'rainbow'],
  // Level 5: 6-sentence computer stories (2 questions)
  ['file', 'password', 'mouse', 'pixels', 'touchscreen', 'keyboard'],
  // Level 6: 6-sentence science & computing stories (2 questions)
  ['packets', 'binary', 'compression', 'gps', 'tides', 'honeycomb'],
  // Level 7 (past): 150-210 word texts across genres (3 questions)
  ['lanternstory', 'libraryletter', 'gardenopinion', 'braillearticle', 'monarcharticle', 'bridgesarticle'],
  // Level 8 (past): two texts that disagree (2 questions)
  ['debate-trail', 'debate-books', 'debate-recess', 'debate-power', 'debate-pets', 'debate-homework'],
] as const;

export type PassageId = (typeof PASSAGES)[number][number];
export type SixSentenceId = (typeof PASSAGES)[4][number] | (typeof PASSAGES)[5][number];
export type ExtendedTextId = (typeof PASSAGES)[6][number];
export type DebatePassageId = (typeof PASSAGES)[7][number];

/** Stories in levels 5 and 6 have six short sentences and two comprehension questions each. */
export const TWO_QUESTION_PASSAGES: ReadonlySet<PassageId> = new Set([...PASSAGES[4], ...PASSAGES[5]]);

/** Longer 150-210 word texts in level 7 (past) have three varied comprehension questions each. */
export const EXTENDED_PASSAGES: ReadonlySet<PassageId> = new Set(PASSAGES[6]);

/** Paired opposing texts in level 8 (past) show View A and View B and ask two comparison questions. */
export const DEBATE_PASSAGES: ReadonlySet<PassageId> = new Set(PASSAGES[7]);

/** Illustration shown beside short passages in levels 1 to 3 (so ages 6 to 8 always have a picture). */
export const PASSAGE_PICTURES: Readonly<Partial<Record<PassageId, EmojiId>>> = {
  octopus: 'octopus',
  wright: 'airplane',
  seahorse: 'fish',
  camel: 'camel',
  owl: 'owl',
  hummingbird: 'bird',
  kangaroo: 'kangaroo',
  plantneeds: 'potted-plant',
  roots: 'seedling',
  babybirds: 'hatching-chick',
  shadows: 'sun',
  soundshake: 'drum',
  pushpull: 'sled',
  pollen: 'sunflower',
  seasons: 'snowflake',
  bee: 'bee',
  ant: 'ant',
  penguin: 'penguin',
  butterfly: 'butterfly',
  otter: 'otter',
  frog: 'frog',
  elephant: 'elephant',
  melting: 'water-drop',
  magnetpull: 'magnet',
  foodchain: 'caterpillar',
  sunlight: 'earth',
  venus: 'planet',
  moon: 'full-moon',
  salt: 'wave',
  lightning: 'lightning',
  polarbear: 'polar-bear',
  bat: 'bat',
  snow: 'snowflake',
};
