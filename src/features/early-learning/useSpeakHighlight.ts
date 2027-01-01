import { useCallback, useRef, useState } from 'react';
import type { ActivityKit } from '../../activityShell/kit.ts';
import type { SpokenHandle } from '../../core/strings/defineStrings.ts';

type SpeakKit = Pick<ActivityKit<unknown>, 'scope' | 'speakSequence'>;

export interface SpeakHighlight<T> {
  /** Currently highlighted item while the newest sequence is speaking, or null once finished. */
  readonly active: T | null;
  /**
   * Speaks `handles` and updates `active` via `mapIndex` as each clip starts. Clears `active`
   * back to `null` when this sequence resolves, unless a newer sequence has started or the
   * round scope was disposed.
   */
  readonly speak: (handles: readonly SpokenHandle[], mapIndex: (index: number) => T | null) => Promise<void>;
  /** Stops tracking any in-flight sequence and clears the highlight immediately. */
  readonly clear: () => void;
}

/**
 * Tracks which item is highlighted during a `kit.speakSequence` call and clears the highlight
 * when that sequence finishes, without letting a superseded sequence clear a newer one.
 */
export function useSpeakHighlight<T = number>(kit: SpeakKit): SpeakHighlight<T> {
  const [active, setActive] = useState<T | null>(null);
  const tokenRef = useRef(0);

  const clear = useCallback(() => {
    tokenRef.current += 1;
    setActive(null);
  }, []);

  const speak = useCallback(
    (handles: readonly SpokenHandle[], mapIndex: (index: number) => T | null): Promise<void> => {
      const token = tokenRef.current + 1;
      tokenRef.current = token;
      return kit
        .speakSequence(handles, (index) => {
          if (kit.scope.disposed || tokenRef.current !== token) return;
          setActive(mapIndex(index));
        })
        .then(() => {
          if (!kit.scope.disposed && tokenRef.current === token) setActive(null);
          return undefined;
        });
    },
    [kit],
  );

  return { active, speak, clear };
}
