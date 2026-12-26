import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { ActivityKit } from '../../../activityShell/kit.ts';
import type { SpokenHandle, StringHandle } from '../../../core/strings/defineStrings.ts';
import { useInputKind } from './inputKind.ts';

/**
 * Keeps the instruction right for what is on screen. It is spoken when `about` changes, such as a
 * new letter or a new step. When only the words change, because the child picked up a keyboard or
 * a mouse, replay says the new words and nothing interrupts. With `about` null nothing is ever
 * spoken: the words only become the replay. `shown` words are printed in place of the spoken ones.
 */
export function useInstruction(
  kit: Pick<ActivityKit<unknown>, 'setInstruction'>,
  about: string | null,
  handles: readonly SpokenHandle[],
  shown: readonly StringHandle[] = handles,
): void {
  const said = useRef<string | null>(null);
  const set = useEffectEvent((speak: boolean) =>
    kit.setInstruction(handles, shown === handles ? { speak } : { speak, shown }),
  );
  const now = `${about ?? ''}\n${handles.map((handle) => handle.id).join(' ')}`;
  useEffect(() => {
    const [subject = ''] = now.split('\n');
    const speak = subject !== '' && said.current !== subject;
    said.current = subject;
    set(speak);
  }, [now]);
}

/**
 * Words that depend on the device, for an activity whose main instruction is the mouse one. A
 * round that starts by touch speaks the touch words. With a mouse the shell speaks the main
 * instruction. Picking up the other device later only changes what replay says. Returns whether
 * the child is using a finger.
 */
export function useDeviceInstruction(
  kit: Pick<ActivityKit<unknown>, 'setInstruction'>,
  words: {
    readonly mouse: readonly SpokenHandle[];
    readonly touch: readonly SpokenHandle[];
    /** Prints only the first sentence, where the screen shows the others. */
    readonly shownFirstOnly?: boolean;
  },
): boolean {
  const { touch } = useInputKind();
  const [startedByTouch] = useState(touch);
  const said = touch ? words.touch : words.mouse;
  useInstruction(kit, startedByTouch ? 'round' : null, said, words.shownFirstOnly === true ? said.slice(0, 1) : said);
  return touch;
}
