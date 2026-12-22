import { useEffect, useRef } from 'react';
import type { ActivityKit } from '../../../../activityShell/kit.ts';

/**
 * How long a step goes without being finished before the lesson points at the next control. It
 * points once per step, so a child who is busy or thinking is never nagged.
 */
export const STALL_HINT_MS = 20_000;

/**
 * Calls `point` when `step` has stayed the same for `STALL_HINT_MS`. Each new step starts the
 * wait again. Pass null when there is nothing left to do.
 */
export function useStallHint(kit: Pick<ActivityKit, 'scope'>, step: string | number | null, point: () => void): void {
  const latest = useRef(point);
  useEffect(() => {
    latest.current = point;
  });
  useEffect(
    () => (step === null ? undefined : kit.scope.setTimeout(() => latest.current(), STALL_HINT_MS)),
    [step, kit.scope],
  );
}
