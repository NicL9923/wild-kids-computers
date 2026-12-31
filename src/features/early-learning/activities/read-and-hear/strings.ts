import { defineStrings, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { ALL_WORDS } from './words.ts';

/** Words whose speech override matches shared catalogs so display text stays consistent. */
const SPEECH_OVERRIDES: Readonly<Record<string, string>> = {
  duck: '/dˈək/',
  shell: '/ʃˈel/',
};

export const strings = defineStrings('read-and-hear', {
  title: { text: 'Read and hear' },
  goal: { text: 'Reads a printed word and picks which speaker says that word.', silent: 'parent' },
  instruction: { text: 'Read the word. Listen to each speaker, then pick the one that says it.' },
  finishLine: { text: 'You read each word and found its matching voice.' },
  togetherLine: { text: 'Write three close words like ship, shop, and chip, say one, and ask your child to tap it.' },
  speakers: { text: 'Speakers to choose from', silent: 'decorative' },
  hearSpeaker1: { text: 'Hear speaker one', silent: 'decorative' },
  hearSpeaker2: { text: 'Hear speaker two', silent: 'decorative' },
  hearSpeaker3: { text: 'Hear speaker three', silent: 'decorative' },
  pickSpeaker1: { text: 'Pick speaker one', silent: 'decorative' },
  pickSpeaker2: { text: 'Pick speaker two', silent: 'decorative' },
  pickSpeaker3: { text: 'Pick speaker three', silent: 'decorative' },
  pickLabel: { text: 'Pick', silent: 'decorative' },
  ...Object.fromEntries(
    ALL_WORDS.map((word) => {
      const speech = SPEECH_OVERRIDES[word];
      const allow =
        word === 'star'
          ? (['star'] as const)
          : word === 'sad'
            ? (['disappointment'] as const)
            : word === 'coin'
              ? (['currency'] as const)
              : undefined;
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
    throw new RangeError(`No spoken read-and-hear word for "${word}".`);
  }
  return handle;
}
