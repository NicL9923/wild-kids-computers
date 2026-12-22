import { useEffect, useMemo } from 'react';
import { quitWork, type QuitWorkRegistry } from '../app/kiosk/quitWork.ts';
import type { Cancel, Scheduler } from '../core/activityKit/scheduler.ts';
import type { KitState } from './kit.ts';
import { kitScheduler } from './kitTime.ts';
import { SAVE_PAUSE_MS } from './timing.ts';

export interface HeldSave<S> {
  readonly saveSoon: KitState<S>['saveSoon'];
  /**
   * Keeps the waiting save where quit and app hide finish it. The returned release saves it at
   * once, as leaving the activity does.
   */
  readonly hold: () => () => void;
}

const NOTHING: Cancel = () => undefined;

/** A save that waits for the child to pause, and that nothing can leave behind. */
export function createHeldSave<S>(
  update: KitState<S>['update'],
  timers: Pick<Scheduler, 'setTimeout'>,
  work: QuitWorkRegistry,
): HeldSave<S> {
  let waiting: (() => S) | null = null;
  let cancel = NOTHING;
  const save = () => {
    const read = waiting;
    if (read === null) return;
    waiting = null;
    cancel();
    update(() => read());
  };
  return {
    saveSoon(read, saved) {
      cancel();
      waiting = read;
      cancel = timers.setTimeout(() => {
        save();
        saved?.();
      }, SAVE_PAUSE_MS);
    },
    hold() {
      const release = work.hold({
        pending: () => waiting !== null,
        finish: () => {
          save();
          return Promise.resolve(true);
        },
      });
      return () => {
        release();
        save();
      };
    },
  };
}

/** `kit.state.saveSoon` for one visit to an activity. */
export function useSaveSoon<S>(update: KitState<S>['update']): KitState<S>['saveSoon'] {
  const held = useMemo(() => createHeldSave<S>(update, kitScheduler, quitWork), [update]);
  useEffect(() => held.hold(), [held]);
  return held.saveSoon;
}
