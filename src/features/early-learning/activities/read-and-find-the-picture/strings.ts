import { defineStrings, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { strings as emojiNames } from '../../../../core/strings/shared/emoji.ts';
import type { Scene } from './level.ts';

export const strings = defineStrings('read-and-find-the-picture', {
  title: { text: 'Read and find the picture' },
  goal: { text: 'Reads a short sentence and picks the picture that shows what it means.', silent: 'parent' },
  instruction: { text: 'Read the sentence. Pick the picture that matches.' },
  readIt: { text: 'Read it to me' },
  scenes: { text: 'Pictures to choose from', silent: 'decorative' },
  the: { text: 'The' },
  isOnThe: { text: 'is on the' },
  isInThe: { text: 'is in the' },
  isUnderThe: { text: 'is under the' },
  isNextToThe: { text: 'is next to the' },
  big: { text: 'big' },
  little: { text: 'little' },
});

function prepHandle(prep: Scene['prep']): SpokenHandle {
  switch (prep) {
    case 'on':
      return strings.isOnThe;
    case 'in':
      return strings.isInThe;
    case 'under':
      return strings.isUnderThe;
    case 'next-to':
      return strings.isNextToThe;
  }
}

/** The printed sentence for a scene, e.g. "The fox is on the bed." */
export function sceneSentenceText(scene: Scene): string {
  const sizePart = scene.size === 'normal' ? '' : `${scene.size === 'big' ? strings.big.text : strings.little.text} `;
  const prepText = prepHandle(scene.prep).text;
  return `${strings.the.text} ${sizePart}${emojiNames[scene.animal].text} ${prepText} ${emojiNames[scene.place].text}.`;
}

/** The spoken clip sequence for a scene, reusing shared emoji names. */
export function sceneSpeech(scene: Scene): SpokenHandle[] {
  const sizeHandles = scene.size === 'normal' ? [] : [scene.size === 'big' ? strings.big : strings.little];
  return [strings.the, ...sizeHandles, emojiNames[scene.animal], prepHandle(scene.prep), emojiNames[scene.place]];
}
