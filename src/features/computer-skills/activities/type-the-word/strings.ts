import { defineStrings, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { DICTATION_SENTENCES, DICTATION_WORDS } from './level.ts';

export const strings = defineStrings('type-the-word', {
  title: { text: 'Type the word' },
  goal: { text: 'Types short words and dictated words or sentences from sound.', silent: 'parent' },
  instruction: { text: 'Look at the picture and type its word.' },
  dictationInstruction: { text: 'Listen carefully and type what you hear.' },
  type: { text: 'Type the word' },
  typeSentence: { text: 'Type the sentence' },
  word: { text: 'The word to type', silent: 'decorative' },
  spaceKey: { text: 'space' },
  periodKey: { text: 'period' },
  ...Object.fromEntries(DICTATION_WORDS.map((word) => [`dict-${word}`, { text: word }])),
  ...Object.fromEntries(DICTATION_SENTENCES.map((sentence) => [`dict-${sentence.id}`, { text: sentence.text }])),
});

const byKey = new Map(Object.values(strings).map((handle) => [handle.key, handle]));

export function dictationHandle(id: string): SpokenHandle {
  const handle = byKey.get(`dict-${id}`);
  if (handle === undefined || handle.kind !== 'spoken') {
    throw new RangeError(`Missing spoken dictation string for "${id}".`);
  }
  return handle;
}
