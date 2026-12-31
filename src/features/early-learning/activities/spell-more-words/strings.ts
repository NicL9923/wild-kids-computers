import { defineStrings, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { ALL_GRAPHEME_WORDS, ALL_SYLLABLE_WORDS } from './words.ts';

/** Speech overrides matching shared catalogs where display text matches an existing clip. */
const SPEECH_OVERRIDES: Readonly<Record<string, string>> = {
  mouth: '/mˈWθ/',
};

const ALL_WORDS = [
  ...new Set([...ALL_GRAPHEME_WORDS.map((item) => item.word), ...ALL_SYLLABLE_WORDS.map((item) => item.word)]),
];

export const strings = defineStrings('spell-more-words', {
  title: { text: 'Spell more words' },
  goal: { text: 'Builds words with later vowel and consonant spellings and with syllable tiles.', silent: 'parent' },
  instruction: { text: 'Listen to the word and put its sound tiles in order.' },
  syllableInstruction: { text: 'Listen to the two-part word and put its syllable tiles in order.' },
  finishLine: { text: 'You built every word with its sound tiles.' },
  togetherLine: { text: 'Clap a two-part word like basket or garden and spell one part at a time together.' },
  hearAgain: { text: 'Hear the word again', silent: 'decorative' },
  boxes: { text: 'Word boxes', silent: 'decorative' },
  tiles: { text: 'Tiles to choose from', silent: 'decorative' },
  tryAnotherPart: { text: 'Listen to each part of the word.' },
  ...Object.fromEntries(
    ALL_WORDS.map((word) => {
      const speech = SPEECH_OVERRIDES[word];
      const allow = word === 'star' ? (['star'] as const) : word === 'coin' ? (['currency'] as const) : undefined;
      return [
        `word-${word}`,
        {
          text: word,
          ...(speech !== undefined ? { speech } : {}),
          ...(allow !== undefined ? { allow } : {}),
        },
      ];
    }),
  ),
});

const byKey = new Map(Object.values(strings).map((handle) => [handle.key, handle]));

export function wordHandle(word: string): SpokenHandle {
  const handle = byKey.get(`word-${word}`);
  if (handle === undefined || handle.kind !== 'spoken') {
    throw new RangeError(`No spoken spell-more-words string for "${word}".`);
  }
  return handle;
}
