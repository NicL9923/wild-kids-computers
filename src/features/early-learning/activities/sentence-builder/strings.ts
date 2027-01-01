import { defineStrings, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { ALL_SENTENCES, type SentenceId } from './sentences.ts';

export const strings = defineStrings('sentence-builder', {
  title: { text: 'Sentence builder' },
  goal: { text: 'Puts written words in order and joins short sentences with because, but, or so.', silent: 'parent' },
  instruction: { text: 'Put the words in order to make this sentence.' },
  joinInstruction: { text: 'Pick the joining word that fits these two ideas best.' },
  places: { text: 'Places for the words', silent: 'decorative' },
  joinPlace: { text: 'Joining word box' },
  tiles: { text: 'Words to use', silent: 'decorative' },
  capitalStart: { text: 'A sentence starts with a capital letter.' },
  capitalLater: { text: 'The capital letter goes at the start.' },
  homophone: { text: 'That word sounds the same. Look at how it is spelled.' },
  whyBecause: { text: 'Because gives the reason why something happened.' },
  whyBut: { text: 'But shows a contrast or a surprise between two ideas.' },
  whySo: { text: 'So shows what happened next as a result.' },
  'joiner-because': { text: 'because' },
  'joiner-but': { text: 'but' },
  'joiner-so': { text: 'so' },
  'joiner-until': { text: 'until' },
  'joiner-or': { text: 'or' },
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

export function joinerHandle(word: string): SpokenHandle {
  const handle = byKey.get(`joiner-${word}`);
  if (handle === undefined || handle.kind !== 'spoken') throw new RangeError(`No spoken joiner for "${word}".`);
  return handle;
}
