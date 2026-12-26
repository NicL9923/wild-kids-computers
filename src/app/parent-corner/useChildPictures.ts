import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { systemScheduler } from '../../core/activityKit/scheduler.ts';
import { compareWorkSummaries, type PictureSummary, type WorkSummary } from '../../core/platform/bridge.ts';
import { WORK_KINDS, type PicturePlace, type WorkKind, type WorkPlace } from '../../core/platform/names.ts';
import { boundedPictures, boundedWorks } from '../../features/paint-studio/boundedPictures.ts';
import { useSessionStore } from '../session/sessionHooks.ts';
import type { ProfilePictures, ProfileWorks } from '../session/sessionStore.ts';

/** One child's pictures, the player or not, with the paint studio's deadlines. */
export function useChildPictures(profileId: string): ProfilePictures {
  const store = useSessionStore();
  return useMemo(() => boundedPictures(store.pictures(profileId), systemScheduler()), [store, profileId]);
}

/** One child's saved works, the player or not, with the paint studio's deadlines. */
export function useChildWorks(profileId: string): ProfileWorks {
  const store = useSessionStore();
  return useMemo(() => boundedWorks(store.works(profileId), systemScheduler()), [store, profileId]);
}

export interface Listing {
  /** Null until the first answer. */
  readonly items: readonly PictureSummary[] | null;
  readonly failed: boolean;
  readonly reload: () => void;
}

export interface WorkListing {
  /** Null until the first answer. Contains every kind that loaded successfully. */
  readonly items: readonly WorkSummary[] | null;
  readonly failed: boolean;
  /** The work kinds whose most recent load failed. */
  readonly failedKinds: readonly WorkKind[];
  readonly reload: () => void;
}

/** The pictures in one place. `reload` lists them again, keeping what is shown meanwhile. */
export function useListing(pictures: ProfilePictures, place: PicturePlace): Listing {
  const [answer, setAnswer] = useState<{ items: readonly PictureSummary[] | null; failed: boolean }>({
    items: null,
    failed: false,
  });
  /** Numbers each listing, so only the newest one's answer is kept. */
  const newest = useRef(0);
  const reload = useCallback(() => {
    newest.current += 1;
    const turn = newest.current;
    void (async () => {
      const listed = await pictures.list(place);
      if (turn !== newest.current) return;
      setAnswer((before) =>
        listed.ok ? { items: listed.value, failed: false } : { items: before.items, failed: true },
      );
    })();
  }, [pictures, place]);
  useEffect(reload, [reload]);
  return { ...answer, reload };
}

/** All kinds of saved works in one place, newest first, retaining kinds that loaded if another fails. */
export function useWorkListing(works: ProfileWorks, place: WorkPlace): WorkListing {
  const [answer, setAnswer] = useState<{
    items: readonly WorkSummary[] | null;
    failedKinds: readonly WorkKind[];
  }>({
    items: null,
    failedKinds: [],
  });
  const byKind = useRef<Partial<Record<WorkKind, readonly WorkSummary[]>>>({});
  const scope = useRef<{ works: ProfileWorks; place: WorkPlace }>({ works, place });
  const newest = useRef(0);
  const reload = useCallback(() => {
    if (scope.current.works !== works || scope.current.place !== place) {
      scope.current = { works, place };
      byKind.current = {};
    }
    newest.current += 1;
    const turn = newest.current;
    void (async () => {
      const results = await Promise.all(
        WORK_KINDS.map(async (kind) => ({ kind, result: await works.list(kind, place) })),
      );
      if (turn !== newest.current) return;
      const failedKinds: WorkKind[] = [];
      for (const { kind, result } of results) {
        if (result.ok) byKind.current[kind] = result.value.items;
        else failedKinds.push(kind);
      }
      const combined = WORK_KINDS.flatMap((kind) => byKind.current[kind] ?? []).toSorted(compareWorkSummaries);
      setAnswer({ items: combined, failedKinds });
    })();
  }, [works, place]);
  useEffect(reload, [reload]);
  return { items: answer.items, failed: answer.failedKinds.length > 0, failedKinds: answer.failedKinds, reload };
}
