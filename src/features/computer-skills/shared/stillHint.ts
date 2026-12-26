import { useEffect, useEffectEvent, useState } from 'react';
import type { ActivityKit } from '../../../activityShell/kit.ts';
import type { Band } from '../../../core/bands.ts';
import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import './stillHint.css';

/**
 * Repeats the current instruction once and sets a highlight flag after 20 still seconds for ages
 * 3 to 5 (CS-F5). Older bands do nothing. Calls `kit.hint()` once so the difficulty model sees the
 * nudge, and never interrupts speech in progress because `kit.onStill` waits for quiet first.
 */
export function useStillHint(
  kit: Pick<ActivityKit<unknown>, 'onStill' | 'hint' | 'speak' | 'speakSequence'>,
  band: Band,
  instruction: readonly SpokenHandle[],
  resetKey: string | number = 'round',
): boolean {
  const [hintedKey, setHintedKey] = useState<string | number | null>(null);
  const fire = useEffectEvent((key: string | number) => {
    setHintedKey(key);
    kit.hint();
    if (instruction.length === 1 && instruction[0] !== undefined) {
      void kit.speak(instruction[0]);
    } else if (instruction.length > 1) {
      void kit.speakSequence(instruction);
    }
  });
  useEffect(() => {
    if (band !== 'band-3-5') return undefined;
    return kit.onStill(() => fire(resetKey));
  }, [kit, band, resetKey]);
  return band === 'band-3-5' && hintedKey === resetKey;
}
