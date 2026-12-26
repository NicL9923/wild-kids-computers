import { useEffect, useRef } from 'react';
import { isKitSpeaking, onKitSpeakingChange, type ActivityKit } from '../../../../activityShell/kit.ts';

/**
 * How long a step goes without being finished before the lesson points at the next control. It
 * points once per step, so a child who is busy or thinking is never nagged.
 */
export const STALL_HINT_MS = 20_000;

/**
 * Calls `point` when `step` has stayed the same for `STALL_HINT_MS` of quiet time. It never fires
 * while speech is playing, restarting the quiet wait once speech ends. Pass null when there is
 * nothing left to do.
 */
export function useStallHint(kit: Pick<ActivityKit, 'scope'>, step: string | number | null, point: () => void): void {
  const latest = useRef(point);
  useEffect(() => {
    latest.current = point;
  });
  useEffect(() => {
    if (step === null) return undefined;
    let done = false;
    let cancelTimer = (): void => undefined;
    const arm = (): void => {
      cancelTimer();
      cancelTimer = (): void => undefined;
      if (done || isKitSpeaking(kit)) return;
      cancelTimer = kit.scope.setTimeout(() => {
        if (done || isKitSpeaking(kit)) return;
        done = true;
        latest.current();
      }, STALL_HINT_MS);
    };
    const unlisten = onKitSpeakingChange(kit, arm);
    arm();
    return () => {
      done = true;
      cancelTimer();
      unlisten();
    };
  }, [step, kit]);
}
