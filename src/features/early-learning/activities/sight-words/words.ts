/**
 * Sight words: the most common words in early reading, ordered by phonics pattern from regular
 * short-vowel words to digraphs, final-e, vowel teams, r-controlled vowels, and tricky heart
 * words. Left out: "a", which a voice says like the letter name, and "live", which has two
 * sounds. Words that sound alike are listed in HOMOPHONES and never share a round.
 */

export const FIRST_SHORT_VOWEL = ['and', 'big', 'can', 'help', 'in', 'it', 'jump', 'not', 'red', 'run', 'up'] as const;

export const FIRST_OPEN_AND_LONG = [
  'is',
  'funny',
  'little',
  'yellow',
  'go',
  'I',
  'me',
  'my',
  'we',
  'see',
  'three',
  'blue',
] as const;

export const FIRST_TEAMS_AND_E = ['away', 'down', 'find', 'for', 'here', 'look', 'make', 'play'] as const;

export const FIRST_HEART_WORDS = ['come', 'one', 'said', 'the', 'to', 'two', 'where', 'you'] as const;

export const FIRST_WORDS = [
  ...FIRST_SHORT_VOWEL,
  ...FIRST_OPEN_AND_LONG,
  ...FIRST_TEAMS_AND_E,
  ...FIRST_HEART_WORDS,
] as const;

export const NEXT_SHORT_VOWEL = ['am', 'at', 'but', 'did', 'get', 'must', 'on', 'ran', 'went', 'yes'] as const;

export const NEXT_DIGRAPH_AND_E = [
  'all',
  'black',
  'she',
  'that',
  'this',
  'well',
  'will',
  'with',
  'ate',
  'be',
  'came',
  'he',
  'like',
  'no',
  'ride',
  'so',
  'white',
] as const;

export const NEXT_TEAMS_AND_HEART = [
  'brown',
  'do',
  'eat',
  'four',
  'good',
  'into',
  'new',
  'now',
  'our',
  'out',
  'please',
  'pretty',
  'saw',
  'say',
  'soon',
  'there',
  'too',
  'under',
  'want',
  'who',
  'are',
  'have',
  'they',
  'was',
  'what',
] as const;

export const NEXT_WORDS = [...NEXT_SHORT_VOWEL, ...NEXT_DIGRAPH_AND_E, ...NEXT_TEAMS_AND_HEART] as const;

export const LATER_REGULAR_AND_OPEN = [
  'an',
  'ask',
  'had',
  'him',
  'just',
  'let',
  'stop',
  'as',
  'has',
  'thank',
  'them',
  'then',
  'think',
  'when',
  'by',
  'fly',
  'give',
  'going',
  'old',
  'open',
  'over',
  'take',
] as const;

export const LATER_TEAMS_AND_HEART = [
  'after',
  'again',
  'any',
  'could',
  'every',
  'from',
  'her',
  'his',
  'how',
  'know',
  'may',
  'of',
  'once',
  'put',
  'round',
  'some',
  'walk',
  'were',
] as const;

export const LATER_WORDS = [...LATER_REGULAR_AND_OPEN, ...LATER_TEAMS_AND_HEART] as const;

export type SightWord = (typeof FIRST_WORDS)[number] | (typeof NEXT_WORDS)[number] | (typeof LATER_WORDS)[number];

export const ALL_WORDS: readonly SightWord[] = [...FIRST_WORDS, ...NEXT_WORDS, ...LATER_WORDS];

/**
 * Words that sound out cleanly grapheme-by-grapheme using `reading/phonics.ts`
 * (short vowels, digraphs sh/ch/th/ck/wh, double ll, final-e, vowel teams, and r-controlled).
 */
export const SOUNDABLE_WORDS: ReadonlySet<SightWord> = new Set([
  // Regular short vowels
  'and',
  'big',
  'can',
  'help',
  'in',
  'it',
  'jump',
  'not',
  'red',
  'run',
  'up',
  'am',
  'at',
  'but',
  'did',
  'get',
  'must',
  'on',
  'ran',
  'went',
  'yes',
  'an',
  'ask',
  'had',
  'him',
  'just',
  'let',
  'stop',
  // Digraphs, double ll, blends
  'black',
  'that',
  'this',
  'well',
  'will',
  'with',
  'them',
  'then',
  'when',
  'three',
  // Final-e
  'make',
  'ate',
  'came',
  'like',
  'ride',
  'white',
  'take',
  // Vowel teams and r-controlled
  'see',
  'play',
  'down',
  'for',
  'brown',
  'eat',
  'now',
  'out',
  'say',
  'soon',
  'too',
  'under',
  'after',
  'her',
  'how',
  'may',
  'round',
]);

/**
 * Every non-soundable sight word with the exact letter indices that do not follow their regular
 * phonics sound. Every word in ALL_WORDS is either in SOUNDABLE_WORDS or here, so no word ever
 * falls back to letter-name spelling.
 */
export const TRICKY_PARTS: Readonly<Partial<Record<SightWord, readonly number[]>>> = {
  // Voiced s (/z/)
  is: [1],
  as: [1],
  has: [2],
  his: [2],
  // Open-syllable long vowels and final y
  go: [1],
  no: [1],
  so: [1],
  I: [0],
  me: [1],
  we: [1],
  be: [1],
  he: [1],
  she: [2],
  my: [1],
  by: [1],
  fly: [2],
  funny: [4],
  little: [4, 5],
  yellow: [4, 5],
  old: [0],
  open: [0],
  over: [0],
  going: [1],
  // Untaught or irregular vowel/consonant patterns
  blue: [2, 3],
  away: [0],
  find: [1],
  here: [1, 2, 3],
  there: [2, 3, 4],
  where: [2, 3, 4],
  look: [1, 2],
  good: [1, 2],
  all: [0],
  four: [1, 2, 3],
  our: [0, 1, 2],
  new: [1, 2],
  please: [4, 5],
  pretty: [1, 5],
  saw: [1, 2],
  thank: [2],
  think: [2],
  // Tricky heart words
  come: [1, 3],
  some: [1, 3],
  one: [0, 1, 2],
  once: [0, 1, 2, 3],
  said: [1, 2],
  the: [2],
  to: [1],
  do: [1],
  into: [3],
  two: [1, 2],
  who: [0, 2],
  you: [1, 2],
  are: [2],
  have: [3],
  give: [3],
  they: [2, 3],
  was: [1, 2],
  what: [2],
  want: [1],
  again: [0, 2, 3],
  any: [0, 2],
  could: [1, 2, 3],
  every: [2, 4],
  from: [2],
  know: [0, 2, 3],
  of: [0, 1],
  put: [1],
  walk: [1, 2],
  were: [1, 2, 3],
};

/** Words that sound the same. Spoken alone, any of them would be right, so they never meet. */
export const HOMOPHONES: readonly (readonly SightWord[])[] = [
  ['to', 'two', 'too'],
  ['for', 'four'],
  ['no', 'know'],
  ['are', 'our'],
];
