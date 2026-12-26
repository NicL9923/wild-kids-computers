import { defineStrings, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { ALL_SENTENCES, type SentenceId } from './sentences.ts';

export const strings = defineStrings('sentence-builder', {
  title: { text: 'Sentence builder' },
  goal: { text: 'Puts written words in order to make a spoken sentence.', silent: 'parent' },
  instruction: { text: 'Put the words in order to make this sentence.' },
  places: { text: 'Places for the words', silent: 'decorative' },
  tiles: { text: 'Words to use', silent: 'decorative' },
  capitalStart: { text: 'A sentence starts with a capital letter.' },
  capitalLater: { text: 'The capital letter goes at the start.' },
  homophone: { text: 'That word sounds the same. Look at how it is spelled.' },
  // One spoken string per sentence, keyed by its id.
  ...Object.fromEntries(ALL_SENTENCES.map((sentence) => [`sentence-${sentence.id}`, { text: sentence.text }])),
});

/** The spoken strings by key, for the lookup below. */
const byKey = new Map(Object.values(strings).map((handle) => [handle.key, handle]));

/** The spoken string for a sentence. Throws for one the list does not have. */
export function sentenceHandle(id: SentenceId): SpokenHandle {
  const handle = byKey.get(`sentence-${id}`);
  if (handle === undefined || handle.kind !== 'spoken') throw new RangeError(`No spoken string for "${id}".`);
  return handle;
}
