import { useCallback, useRef, useState } from 'react';
import type { Scope } from '../../../core/activityKit/scope.ts';

export type LockReason = 'effect' | 'leaving' | 'switching' | 'opening-page';

/**
 * Reasons painting has to wait. `isLocked` and `isHeld` answer at once, before the next render,
 * so two presses in one frame cannot both get through.
 */
export function useLocks(scope: Scope) {
  const counts = useRef<Map<LockReason, number>>(new Map());
  const [locks, setLocks] = useState<ReadonlySet<LockReason>>(() => new Set());

  /** Takes a lock and returns the way to give it back. */
  const acquireLock = useCallback(
    (reason: LockReason): (() => void) => {
      const held = counts.current;
      held.set(reason, (held.get(reason) ?? 0) + 1);
      if (!scope.disposed) setLocks(new Set(held.keys()));
      let released = false;
      return () => {
        if (released) return;
        released = true;
        const next = (held.get(reason) ?? 1) - 1;
        if (next <= 0) held.delete(reason);
        else held.set(reason, next);
        if (!scope.disposed) setLocks(new Set(held.keys()));
      };
    },
    [scope],
  );
  const isLocked = useCallback((): boolean => counts.current.size > 0, []);
  const isHeld = useCallback((reason: LockReason): boolean => counts.current.has(reason), []);

  return { locks, acquireLock, isLocked, isHeld };
}

export type Locks = ReturnType<typeof useLocks>;
