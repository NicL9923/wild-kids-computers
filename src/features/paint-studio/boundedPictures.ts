import { useMemo } from 'react';
import { usePictures } from '../../app/session/sessionHooks.ts';
import type { BridgeResult, ProfilePictures } from '../../app/session/sessionStore.ts';
import { withDeadline } from '../../core/activityKit/deadline.ts';
import { systemScheduler, type Scheduler } from '../../core/activityKit/scheduler.ts';
import { BridgeError } from '../../core/platform/bridge.ts';

/** How long the studio waits for I/O before showing a problem or indicating a slow action. */
export const PICTURE_CALL_DEADLINE_MS = 10_000;

/**
 * Bound the studio's wait, including time in the queue. The gallery owns its slow indication
 * for copy, trash and restore, and needs their real outcomes to offer Undo and avoid duplicates.
 */
export function boundedPictures(
  pictures: ProfilePictures,
  timers: Pick<Scheduler, 'setTimeout'>,
  ms: number = PICTURE_CALL_DEADLINE_MS,
): ProfilePictures {
  function bound<A extends unknown[], T>(
    name: string,
    call: (...args: A) => Promise<BridgeResult<T>>,
  ): (...args: A) => Promise<BridgeResult<T>> {
    return (...args) =>
      withDeadline(call(...args), ms, timers, `The picture call ${name}`).catch((error: unknown): BridgeResult<T> => ({
        ok: false,
        error: new BridgeError('io', error instanceof Error ? error.message : String(error)),
      }));
  }
  return {
    profileId: pictures.profileId,
    list: bound('list', pictures.list),
    read: bound('read', pictures.read),
    save: bound('save', pictures.save),
    copy: pictures.copy,
    trash: pictures.trash,
    restore: pictures.restore,
    purge: bound('purge', pictures.purge),
  };
}

/** The active profile's pictures with real-time studio deadlines. */
export function useBoundedPictures(): ProfilePictures {
  const pictures = usePictures();
  return useMemo(() => boundedPictures(pictures, systemScheduler()), [pictures]);
}
