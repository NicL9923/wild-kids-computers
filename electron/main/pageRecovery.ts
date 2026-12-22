import type { MessageBoxOptions } from 'electron';

/** A second failure this soon after the first means reloading does not help. */
export const CRASH_LOOP_MS = 60_000;
/** How long a page may be busy before the family is offered a way out. */
export const FREEZE_GRACE_MS = 10_000;

/** Shown when the app failed twice. No instruction for a child: an adult reads this. */
export const CRASH_MESSAGE = {
  type: 'info',
  message: 'The app stopped working twice.',
  detail: 'Close it and open it again. Saved pictures are safe.',
  buttons: ['Close'],
  noLink: true,
} satisfies MessageBoxOptions;

/** Shown when the page stays busy. The first button, and Escape, keep waiting. */
export const FROZEN_QUESTION = {
  type: 'question',
  message: 'The app is not answering.',
  detail: 'You can wait, or close it. Closing can lose the newest strokes of a painting.',
  buttons: ['Keep waiting', 'Close'],
  defaultId: 0,
  cancelId: 0,
  noLink: true,
} satisfies MessageBoxOptions;

export interface PageRecoveryOptions<Timer> {
  /** Loads the app's page again in the same window, which keeps fullscreen and kiosk lock. */
  reload: () => void;
  /** Shows CRASH_MESSAGE and resolves when the adult dismisses it. */
  explainCrash: () => Promise<void>;
  /** Shows FROZEN_QUESTION. Resolves true to close. Aborting the signal takes it away. */
  askToClose: (signal: AbortSignal) => Promise<boolean>;
  /** Closes the window without asking the page. */
  close: () => void;
  /** A close or a shutdown is waiting on the page, so there is nothing to bring back. */
  isClosing: () => boolean;
  now: () => number;
  setTimeout: (callback: () => void, ms: number) => Timer;
  clearTimeout: (timer: Timer) => void;
}

/**
 * What happens when the app's page crashes, fails to load, or stops answering. A child must not
 * be left in front of a dead window, above all under kiosk lock, where the usual way out is a
 * parent gate the page itself draws.
 */
export function createPageRecovery<Timer>(options: PageRecoveryOptions<Timer>) {
  let lastFailure: number | undefined;
  let gaveUp = false;
  let grace: Timer | undefined;
  let question: AbortController | undefined;

  function stopWaiting(): void {
    if (grace !== undefined) options.clearTimeout(grace);
    grace = undefined;
    question?.abort();
    question = undefined;
  }

  function waitThenAsk(): void {
    grace = options.setTimeout(() => void ask(), FREEZE_GRACE_MS);
  }

  async function ask(): Promise<void> {
    grace = undefined;
    question = new AbortController();
    const { signal } = question;
    const close = await options.askToClose(signal).catch(() => false);
    if (signal.aborted) return;
    question = undefined;
    if (close) options.close();
    else waitThenAsk();
  }

  return {
    /** The page's process is gone, or the page did not load. */
    failed(): void {
      stopWaiting();
      if (gaveUp) return;
      if (options.isClosing()) {
        options.close();
        return;
      }
      const time = options.now();
      if (lastFailure !== undefined && time - lastFailure < CRASH_LOOP_MS) {
        gaveUp = true;
        const leave = () => options.close();
        void options.explainCrash().then(leave, leave);
        return;
      }
      lastFailure = time;
      // Loading from inside the crash event itself can bring the main process down.
      options.setTimeout(options.reload, 0);
    },

    /** Electron reports the page as unresponsive. */
    frozen(): void {
      if (!gaveUp && grace === undefined && question === undefined) waitThenAsk();
    },

    /** The page answers again. */
    answering: stopWaiting,
  };
}
