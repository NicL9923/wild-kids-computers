import { useEffect, useEffectEvent, useRef } from 'react';
import type { ActivityKit } from '../../../activityShell/kit.ts';
import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';

/**
 * Keeps the instruction right for what is on screen. It is spoken when `about` changes, such as a
 * new letter or a new step. When only the words change, because the child picked up a keyboard or
 * a mouse, replay says the new words and nothing interrupts.
 */
export function useInstruction(
  kit: Pick<ActivityKit<unknown>, 'setInstruction'>,
  about: string,
  handles: readonly SpokenHandle[],
): void {
  const said = useRef<string | null>(null);
  const set = useEffectEvent((speak: boolean) => kit.setInstruction(handles, { speak }));
  const now = `${about}\n${handles.map((handle) => handle.id).join(' ')}`;
  useEffect(() => {
    const [subject = ''] = now.split('\n');
    const speak = said.current !== subject;
    said.current = subject;
    set(speak);
  }, [now]);
}
