import { defineStrings, t, type SpokenHandle, type StringHandle } from '../../../../core/strings/defineStrings.ts';
import type { Scene } from './level.ts';

/**
 * Two natural phrases per sentence (subject + ending), so "Read it to me" flows smoothly instead
 * of stitching four or five single words together.
 */
export const strings = defineStrings('read-and-find-the-picture', {
  title: { text: 'Read and find the picture' },
  goal: { text: 'Reads a short sentence and picks the picture that shows what it means.', silent: 'parent' },
  instruction: { text: 'Read the sentence. Pick the picture that matches.' },
  readIt: { text: 'Read it to me' },
  scenes: { text: 'Pictures to choose from', silent: 'decorative' },
  // Subject phrases (10 animals x 3 sizes = 30 clips).
  'subject-normal-cat': { text: 'The cat' },
  'subject-big-cat': { text: 'The big cat' },
  'subject-little-cat': { text: 'The little cat' },
  'subject-normal-dog': { text: 'The dog' },
  'subject-big-dog': { text: 'The big dog' },
  'subject-little-dog': { text: 'The little dog' },
  'subject-normal-pig': { text: 'The pig' },
  'subject-big-pig': { text: 'The big pig' },
  'subject-little-pig': { text: 'The little pig' },
  'subject-normal-fox': { text: 'The fox' },
  'subject-big-fox': { text: 'The big fox' },
  'subject-little-fox': { text: 'The little fox' },
  'subject-normal-bat': { text: 'The bat' },
  'subject-big-bat': { text: 'The big bat' },
  'subject-little-bat': { text: 'The little bat' },
  'subject-normal-frog': { text: 'The frog' },
  'subject-big-frog': { text: 'The big frog' },
  'subject-little-frog': { text: 'The little frog' },
  'subject-normal-duck': { text: 'The duck', speech: '/ðə dˈək/' },
  'subject-big-duck': { text: 'The big duck' },
  'subject-little-duck': { text: 'The little duck' },
  'subject-normal-crab': { text: 'The crab' },
  'subject-big-crab': { text: 'The big crab' },
  'subject-little-crab': { text: 'The little crab' },
  'subject-normal-goat': { text: 'The goat' },
  'subject-big-goat': { text: 'The big goat' },
  'subject-little-goat': { text: 'The little goat' },
  'subject-normal-owl': { text: 'The owl' },
  'subject-big-owl': { text: 'The big owl' },
  'subject-little-owl': { text: 'The little owl' },
  // Ending phrases (5 places x 3 physically real prepositions = 15 clips).
  'end-on-bed': { text: 'is on the bed.' },
  'end-in-bed': { text: 'is in the bed.' },
  'end-under-bed': { text: 'is under the bed.' },
  'end-on-van': { text: 'is on the van.' },
  'end-in-van': { text: 'is in the van.' },
  'end-next-to-van': { text: 'is next to the van.' },
  'end-on-box': { text: 'is on the box.' },
  'end-in-box': { text: 'is in the box.' },
  'end-next-to-box': { text: 'is next to the box.' },
  'end-on-tent': { text: 'is on the tent.' },
  'end-in-tent': { text: 'is in the tent.' },
  'end-next-to-tent': { text: 'is next to the tent.' },
  'end-on-chair': { text: 'is on the chair.' },
  'end-under-chair': { text: 'is under the chair.' },
  'end-next-to-chair': { text: 'is next to the chair.' },
});

const BY_KEY: Readonly<Record<string, StringHandle>> = strings;

function lookupSpoken(key: string): SpokenHandle {
  const handle = BY_KEY[key];
  if (handle === undefined || handle.kind !== 'spoken') {
    throw new RangeError(`Missing spoken read-and-find-the-picture string "${key}".`);
  }
  return handle;
}

function subjectHandle(scene: Scene): SpokenHandle {
  return lookupSpoken(`subject-${scene.size}-${scene.animal}`);
}

function endingHandle(scene: Scene): SpokenHandle {
  return lookupSpoken(`end-${scene.prep}-${scene.place}`);
}

/** The printed sentence for a scene, e.g. "The fox is on the bed." */
export function sceneSentenceText(scene: Scene): string {
  return `${t(subjectHandle(scene))} ${t(endingHandle(scene))}`;
}

/** Two natural spoken phrases for a scene: subject and ending. */
export function sceneSpeech(scene: Scene): SpokenHandle[] {
  return [subjectHandle(scene), endingHandle(scene)];
}
