import { useBlocker, useNavigate } from '@tanstack/react-router';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { createScopeLifetime } from '../../../activityShell/useScope.ts';
import { kitScheduler } from '../../../activityShell/kitTime.ts';
import { quitWork } from '../../../app/kiosk/quitWork.ts';
import { CLOSING_PATH } from '../../../app/paths.ts';
import { useSessionLength } from '../../../app/session/sessionHooks.ts';
import type { ProfilePictures } from '../../../app/session/sessionStore.ts';
import { withDeadline } from '../../../core/activityKit/deadline.ts';
import { systemScheduler } from '../../../core/activityKit/scheduler.ts';
import type { Scope } from '../../../core/activityKit/scope.ts';
import { DOCUMENT_HEIGHT, DOCUMENT_WIDTH } from '../../../core/paint/document.ts';
import { surfaceFromData, type Surface } from '../../../core/paint/surface.ts';
import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { coloringPageById } from '../../../registry/coloringPages.ts';
import { useBoundedPictures } from '../boundedPictures.ts';
import { clearStartingPicture, paintLines, peekStartingPicture, type StartingPicture } from '../startingPicture.ts';
import { strings } from '../strings.ts';
import { createEffectRunner, startEffectWorker, type EffectRunner } from '../worker/effectRunner.ts';
import { Autosaver, type KeptPicture } from './autosave.ts';
import { decodePngUrl, fitOnPaper } from './browserPixels.ts';
import { decodePicture, encodePicture } from './pictureFile.ts';
import type { StudioCanvasHandle } from './StudioCanvas.tsx';
import { StudioDocument } from './studioDocument.ts';
import { AUTOSAVE_DELAY_MS, AUTOSAVE_MAX_WAIT_MS, SESSION_CHECK_MS } from './timing.ts';
import { unflattenUnderMask } from './unflatten.ts';
import type { Locks } from './useLocks.ts';

/** How long input waits after a save for leaving, in case the route change that asked for it never came. */
const STALLED_LEAVE_MS = 2000;
/**
 * How long decoding a picture or a coloring page mask may take before the studio gives up on it.
 * Decoding a 1600 by 1000 PNG is faster than encoding one, which `npm run perf` puts under 0.6
 * seconds even for a picture of pure noise.
 */
const DECODE_DEADLINE_MS = 10_000;
/** Real time, for deadlines on work that runs in real time even when a test pins the kit's clock. */
const realTime = systemScheduler();

/** The line mask of a coloring page. Rejects when it cannot be read in time. */
export function decodePageMask(url: string): Promise<Surface> {
  return withDeadline(decodePngUrl(url), DECODE_DEADLINE_MS, realTime, 'Decoding the page');
}

function pictureFromStart(start: StartingPicture): Surface {
  if (start.kind === 'lines') return paintLines(start);
  const source = surfaceFromData(start.width, start.height, start.data);
  return start.width === DOCUMENT_WIDTH && start.height === DOCUMENT_HEIGHT
    ? source
    : fitOnPaper(source, DOCUMENT_WIDTH, DOCUMENT_HEIGHT);
}

/** Opens a gallery picture, with its coloring page lines back on their own layer. Null when it cannot be read. */
async function openGalleryPicture(pictures: ProfilePictures, id: string): Promise<StudioDocument | null> {
  const read = await pictures.read(id, 'picture');
  if (!read.ok) return null;
  try {
    const { picture, pageId } = await withDeadline(
      decodePicture(read.value),
      DECODE_DEADLINE_MS,
      realTime,
      'Decoding the picture',
    );
    const page = pageId === null ? undefined : coloringPageById(pageId);
    const mask = page === undefined ? null : await decodePageMask(page.mask);
    const studio = new StudioDocument();
    studio.load(mask === null ? picture : unflattenUnderMask(picture, mask), mask, page?.id ?? null);
    return studio;
  } catch {
    return null;
  }
}

interface KeptPictureOptions {
  /** The gallery picture to open, or null for blank paper or a starting picture. */
  readonly pictureId: string | null;
  readonly scopeLifetime: ReturnType<typeof createScopeLifetime>;
  readonly locks: Locks;
  readonly canvasRef: RefObject<StudioCanvasHandle | null>;
  /** Puts away any letters being typed, after the studio has committed them. */
  readonly closeText: () => void;
  readonly say: (handle: SpokenHandle) => void;
}

/**
 * Everything that keeps the child's picture safe: opening it, saving it as it changes, and saving
 * it again before anything takes it off the screen. It also owns the effect worker, which the
 * saver uses to encode. Call it before any effect that uses the scope, which it opens.
 */
export function useKeptPicture({ pictureId, scopeLifetime, locks, canvasRef, closeText, say }: KeptPictureOptions) {
  const { scope } = scopeLifetime;
  const { acquireLock, isLocked, isHeld } = locks;
  const pictures = useBoundedPictures();
  const { isLimitReached } = useSessionLength();
  const navigate = useNavigate();

  const runnerRef = useRef<EffectRunner | null>(null);
  const [ready, setReady] = useState(false);
  const [studio, setStudio] = useState(() => new StudioDocument());
  const [openState, setOpenState] = useState<'opening' | 'opened' | 'new' | 'failed'>('opening');
  const [, setRenderCount] = useState(0);
  /** The newest save failed. The picture stays, and the screen says so. */
  const [saveFailed, setSaveFailed] = useState(false);
  const saverRef = useRef<Autosaver | null>(null);
  /** Work that will still change the picture, such as a magic effect. Leaving waits for it. */
  const pendingWorkRef = useRef<Promise<void> | null>(null);
  const studioRef = useRef(studio);
  useLayoutEffect(() => {
    studioRef.current = studio;
  }, [studio]);

  // The timers, frames, and worker live as long as the screen. Before the worker stops, the
  // picture is saved one last time, in case the screen closed without a route change, such as
  // when the profile stopped being ready. Every route change has saved it already; see below.
  useEffect(() => {
    scopeLifetime.open();
    const runner = createEffectRunner(startEffectWorker, encodePicture, realTime);
    runnerRef.current = runner;
    let live = true;
    void (async () => {
      await runner.warm();
      if (live) setReady(true);
    })();
    return () => {
      live = false;
      if (runnerRef.current === runner) runnerRef.current = null;
      const saver = saverRef.current;
      saverRef.current = null;
      scopeLifetime.close();
      void (async () => {
        try {
          await saver?.keep();
        } finally {
          saver?.dispose();
          runner.dispose();
        }
      })();
    };
  }, [scopeLifetime]);

  /** Saving fails or works again. The child and the adult hear and see it the first time it fails. */
  const onFailingChange = useCallback(
    (failing: boolean) => {
      setSaveFailed(failing);
      if (failing) say(strings.pictureNotSaved);
    },
    [say],
  );

  /** Says again that the picture is not saved, when a try to leave it found saving still failing. */
  const repeatNotSaved = useCallback(
    (wasFailing: boolean) => {
      if (wasFailing) say(strings.pictureNotSaved);
    },
    [say],
  );

  /** Puts down any letters being typed and lifts the pen. */
  const settle = useCallback(() => {
    canvasRef.current?.lift();
    studioRef.current.end();
    closeText();
  }, [canvasRef, closeText]);

  /**
   * Shows another picture. The saver saves the old one first and lets go of it only when that
   * landed. Resolves to whether it switched; on false the old picture stays, and the child heard why.
   */
  const switchPicture = useCallback(
    async (next: KeptPicture): Promise<boolean> => {
      const release = acquireLock('switching');
      try {
        const saver = saverRef.current;
        if (saver === null || scope.disposed || isHeld('leaving')) return false;
        settle();
        const wasFailing = saver.failing;
        const switched = await saver.switchTo(next);
        if (switched) {
          if (!scope.disposed) setStudio(next.studio);
        } else {
          repeatNotSaved(wasFailing);
        }
        return switched;
      } finally {
        release();
      }
    },
    [acquireLock, isHeld, repeatNotSaved, scope, settle],
  );

  /**
   * Moves to another sheet of paper: start over, or an undo or redo across it. The sheet on
   * screen is saved first; if that fails it stays, and the child hears why.
   */
  const turnPage = useCallback(
    async (turn: () => void): Promise<void> => {
      const saver = saverRef.current;
      if (saver === null || scope.disposed) return;
      const release = acquireLock('switching');
      try {
        const wasFailing = saver.failing;
        const turned = await saver.turnPage(() => {
          if (!scope.disposed && !isHeld('leaving')) turn();
        });
        if (!turned) repeatNotSaved(wasFailing);
      } finally {
        release();
      }
    },
    [acquireLock, isHeld, repeatNotSaved, scope],
  );

  // Open the starting picture, the gallery picture, or blank paper.
  useEffect(() => {
    if (openState !== 'opening') return undefined;
    const runner = runnerRef.current;
    if (runner === null) return undefined;
    let cancelled = false;
    async function open(activeScope: Scope, activeRunner: EffectRunner): Promise<void> {
      // Yield a microtask for blank/starting opens too, so React StrictMode's discarded first mount
      // cancels before consuming a starting picture, creating an autosaver, or speaking.
      const next =
        pictureId === null
          ? await Promise.resolve(new StudioDocument())
          : await openGalleryPicture(pictures, pictureId);
      if (cancelled) return;
      if (next === null) {
        setOpenState('failed');
        return;
      }
      const start = pictureId === null ? peekStartingPicture() : null;
      if (start !== null) {
        next.replace(pictureFromStart(start), null, null);
        clearStartingPicture(start);
      }
      // A starting picture is new work, so it saves. An opened picture saves only after a change.
      saverRef.current = new Autosaver(
        {
          scope: activeScope,
          delayMs: AUTOSAVE_DELAY_MS,
          maxWaitMs: AUTOSAVE_MAX_WAIT_MS,
          now: () => kitScheduler.monotonic(),
          encode: (owner, encodeOptions) => activeRunner.encode(owner.doc, owner.pageId, encodeOptions),
          save: pictures.save,
          onFailingChange,
        },
        { studio: next, id: pictureId, savedVersion: start === null ? next.version : 0 },
      );
      setStudio(next);
      setOpenState(pictureId === null ? 'new' : 'opened');
      say(strings.instruction);
    }
    void open(scope, runner);
    return () => {
      cancelled = true;
    };
  }, [scope, openState, pictureId, pictures, onFailingChange, say]);

  // Re-render when the picture changes, so undo and redo stay current. The saver saves on its own.
  useEffect(() => studio.subscribe(() => setRenderCount((count) => count + 1)), [studio]);

  /**
   * Saves everything, the stroke in progress and typed letters too, where undo takes them off
   * again: nothing open can be saved. A running effect is waited for. It takes no lock, so a
   * child who comes straight back paints at once. Resolves to whether the picture is safe; when a
   * save failed, the child heard why.
   */
  const savePicture = useCallback(async (): Promise<boolean> => {
    const saver = saverRef.current;
    if (saver === null) return true;
    const pending = pendingWorkRef.current;
    if (pending !== null) await pending.catch(() => undefined);
    // With no effect running this is still the event that asked, so what is open goes on now.
    settle();
    const wasFailing = saver.failing;
    // Not `keep`, which would cut off a stroke the child starts while this save runs.
    const kept = await saver.flush();
    if (!kept) repeatNotSaved(wasFailing);
    return kept;
  }, [settle, repeatNotSaved]);

  /**
   * `savePicture` before the studio lets go of the picture. Input waits meanwhile, so nothing new
   * lands after the save. On false the picture stays on screen.
   */
  const keepPicture = useCallback(async (): Promise<boolean> => {
    const release = acquireLock('leaving');
    let kept = false;
    try {
      kept = await savePicture();
    } finally {
      if (!kept) {
        release();
      } else {
        // The screen closes next. If something stopped that route change, input comes back.
        scope.setTimeout(release, STALLED_LEAVE_MS);
      }
    }
    return kept;
  }, [acquireLock, savePicture, scope]);

  // Every way out of the studio is a route change: the exit and gallery controls, browser history,
  // the session limit, another feature's link. Each one waits here until the picture is saved,
  // and stays when it could not be.
  useBlocker({
    shouldBlockFn: async ({ current, next }) => {
      const same = current.pathname === next.pathname && JSON.stringify(current.search) === JSON.stringify(next.search);
      if (same) return false;
      return !(await keepPicture());
    },
    enableBeforeUnload: false,
  });

  // Quitting the app and hiding it finish the same save; see src/app/kiosk/quitWork.ts.
  useEffect(
    () =>
      quitWork.hold({
        // A magic effect still being worked out has not changed the picture yet, but it will.
        pending: () => pendingWorkRef.current !== null || (saverRef.current?.hasUnsavedChanges ?? false),
        finish: savePicture,
      }),
    [savePicture],
  );

  const leave = useCallback((to: string) => void navigate({ to }), [navigate]);

  // When the parent's session length is used up, wait for the pen to lift, save, and close calmly.
  useEffect(() => {
    return scope.setInterval(() => {
      if (canvasRef.current?.penDown === true || isLocked() || studioRef.current.stroking) return;
      // A picture that cannot be saved keeps the child here; the screen already says so.
      if (saverRef.current?.failing === true) return;
      if (isLimitReached()) leave(CLOSING_PATH);
    }, SESSION_CHECK_MS);
  }, [scope, canvasRef, isLimitReached, isLocked, leave]);

  const hasContent = useCallback((): boolean => {
    const saver = saverRef.current;
    return saver !== null && (saver.pictureId !== null || saver.hasUnsavedChanges);
  }, []);
  const trackWork = useCallback((work: Promise<void>): void => {
    pendingWorkRef.current = work;
    const forget = () => {
      if (pendingWorkRef.current === work) pendingWorkRef.current = null;
    };
    void work.then(forget, forget);
  }, []);
  const retryOpen = useCallback(() => setOpenState('opening'), []);

  return {
    studio,
    studioRef,
    runnerRef,
    ready,
    openState,
    retryOpen,
    saveFailed,
    settle,
    switchPicture,
    turnPage,
    hasContent,
    trackWork,
    leave,
  };
}
