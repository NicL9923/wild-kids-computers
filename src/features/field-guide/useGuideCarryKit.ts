import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useScope } from '../../activityShell/useScope.ts';
import type { SfxName } from '../../audio/sfx/sfxNames.ts';
import type { Scope } from '../../core/activityKit/scope.ts';
import type { SpokenHandle } from '../../core/strings/defineStrings.ts';
import { useCheckpoint } from './useCheckpoint.ts';

export interface GuideCarryKit {
  readonly scope: Scope;
  readonly play: (name: SfxName) => void;
  readonly speak: (handle: SpokenHandle) => void;
  readonly speakLabel: (handle: SpokenHandle) => void;
  /** Holds the session-length checkpoint while a carry is active. Returns an idempotent release function. */
  readonly holdCheckpoint: () => () => void;
  /** True while at least one carry holds the checkpoint. */
  readonly held: boolean;
}

interface Options {
  readonly speak: (handle: SpokenHandle) => void;
  readonly speakLabel: (handle: SpokenHandle) => void;
  /** Optional sound player (defaults to a no-op so lab tests can render without AudioProvider). */
  readonly play?: ((name: SfxName) => void) | undefined;
  /** Optional session-length checkpoint callback; pass `undefined` when LabFrame already owns it. */
  readonly checkpoint?: (() => boolean) | undefined;
}

/**
 * Small adapter that gives Field guide lessons and labs the exact subset of `ActivityKit` that
 * `useCarry` needs (scope, sound, speech, and checkpoint hold). Reuse this for drag/place, order,
 * and split lessons inside `src/features/field-guide/`.
 */
export function useGuideCarryKit({ speak, speakLabel, play, checkpoint }: Options): GuideCarryKit {
  const scope = useScope();
  const [holds, setHolds] = useState(0);
  useCheckpoint(checkpoint, holds > 0);
  const playRef = useRef(play);
  useLayoutEffect(() => {
    playRef.current = play;
  });

  const safePlay = useCallback((name: SfxName) => {
    playRef.current?.(name);
  }, []);

  const holdCheckpoint = useCallback(() => {
    setHolds((count) => count + 1);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      setHolds((count) => Math.max(0, count - 1));
    };
  }, []);

  return useMemo(
    () => ({ scope, play: safePlay, speak, speakLabel, holdCheckpoint, held: holds > 0 }),
    [scope, safePlay, speak, speakLabel, holdCheckpoint, holds],
  );
}
