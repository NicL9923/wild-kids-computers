import { systemScheduler, type Cancel } from '../../core/activityKit/scheduler.ts';
import type { CloseRequest, PlatformBridge } from '../../core/platform/bridge.ts';
import type { RequestParentGate } from '../parent-gate/reasons.ts';
import type { QuitWorkRegistry } from './quitWork.ts';

type WindowControl = PlatformBridge['window'];

/**
 * How long a quit waits for unsaved work. A hung save must not keep the app from closing, so
 * past this the app quits anyway. Encoding and saving a picture takes well under a second.
 */
export const QUIT_DEADLINE_MS = 5_000;

const NOTHING: Cancel = () => undefined;

export interface QuitFlowOptions {
  readonly window: Pick<WindowControl, 'acknowledgeCloseRequest' | 'quit'>;
  /** Whether the app can close itself. A browser tab cannot: only the person at it closes it. */
  readonly canQuit: boolean;
  readonly askParent: RequestParentGate;
  /** Work screens hold, such as an unsaved picture. */
  readonly work: QuitWorkRegistry;
  /** The session's queued writes. */
  readonly session: {
    readonly flush: () => Promise<void>;
    readonly hasPendingWork: () => boolean;
    readonly hasFailedWrites: () => boolean;
  };
  /** Real time, never a test's pinned clock, so the deadline always passes. */
  readonly setTimeout: (callback: () => void, ms: number) => Cancel;
  readonly deadlineMs?: number;
}

export interface QuitFlow {
  /**
   * Someone tried to close the window. The main process waits a few seconds for an answer and
   * then closes anyway, so this acknowledges at once, before any saving or typing. Under kiosk
   * lock the app quits only when the parent gate passes; without it, the app saves and quits.
   * Resolves to whether it quit.
   */
  closeRequested(request: CloseRequest): Promise<boolean>;
  /** An adult chose to close the app past the parent gate, such as on the closing screen. */
  quit(): Promise<boolean>;
  /**
   * The window is about to close without asking, as it does with kiosk lock off. Returns true
   * when the close must wait: the flow then finishes the work and quits by itself.
   */
  unloadRequested(): boolean;
}

/**
 * Quitting the app. Before the window closes, every piece of held work and every queued session
 * write finishes. When work fails, such as a picture that could not be saved, the app stays open
 * once, so the screen that holds it can tell the child and the adult; the next attempt quits. When
 * the work does not finish before the deadline, the app quits anyway.
 */
export function createQuitFlow(options: QuitFlowOptions): QuitFlow {
  const deadlineMs = options.deadlineMs ?? QUIT_DEADLINE_MS;
  let quitting = false;
  let stoppedOnce = false;
  let running: Promise<boolean> | null = null;

  async function finishWork(): Promise<'done' | 'failed' | 'late'> {
    let cancel = NOTHING;
    let lateFired = false;
    const late = new Promise<'late'>((resolve) => {
      cancel = options.setTimeout(() => {
        lateFired = true;
        resolve('late');
      }, deadlineMs);
    });
    let sessionRetries = 0;
    const work = (async () => {
      for (;;) {
        const finished = await options.work.finish();
        if (lateFired) return 'late';
        await options.session.flush();
        if (lateFired) return 'late';
        if (!finished) return 'failed';
        // Only a failed write stops Quit. A child still tapping adds play time, which must not.
        if (options.session.hasFailedWrites()) {
          if (sessionRetries < 1) {
            sessionRetries += 1;
            // Yield so the deadline can fire even if a flush resolves synchronously while staying pending.
            await new Promise<void>((resolve) => systemScheduler().setTimeout(resolve, 0));
            if (lateFired) return 'late';
            continue;
          }
          return 'failed';
        }
        // Recheck editor work so edits made while session.flush() waited are saved before quitting.
        if (!options.work.pending()) return 'done';
        // Work that says it finished but stays pending must not keep the deadline from firing.
        await new Promise<void>((resolve) => systemScheduler().setTimeout(resolve, 0));
        if (lateFired) return 'late';
      }
    })();
    try {
      return await Promise.race([work, late]);
    } finally {
      lateFired = true;
      cancel();
    }
  }

  function finishAndQuit(): Promise<boolean> {
    running ??= (async () => {
      try {
        const outcome = await finishWork();
        if (outcome === 'failed' && !stoppedOnce) {
          stoppedOnce = true;
          return false;
        }
        // The work is saved. A tab the adult chose to keep stays, and holds its unload again.
        if (!options.canQuit) return false;
        quitting = true;
        try {
          await options.window.quit();
        } catch {
          // Still open, so later work needs the unload held again.
          quitting = false;
          return false;
        }
        return true;
      } finally {
        running = null;
      }
    })();
    return running;
  }

  return {
    async closeRequested(request) {
      await options.window.acknowledgeCloseRequest();
      if (request.kioskLock && !(await options.askParent('quit'))) return false;
      return finishAndQuit();
    },
    quit: finishAndQuit,
    unloadRequested() {
      if (quitting) return false;
      if (running === null && !options.work.pending() && !options.session.hasPendingWork()) return false;
      void finishAndQuit();
      return true;
    },
  };
}
