import type { CloseRequest, OsFamily, WindowState } from '../../src/core/platform/bridge.ts';

/** How long the renderer has to answer a close request before the close goes through. */
const CLOSE_ACK_TIMEOUT_MS = 3_000;
/** How long a system shutdown waits for the renderer to save. */
const SHUTDOWN_TIMEOUT_MS = 2_000;

/** The parts of BrowserWindow the kiosk lock uses. */
export interface LockableWindow {
  on(event: 'close', listener: (event: { preventDefault(): void }) => void): unknown;
  on(event: 'leave-full-screen', listener: () => void): unknown;
  close(): void;
  /** Closes without running the page's unload handlers, which a hung page never finishes. */
  destroy(): void;
  isDestroyed(): boolean;
  isFullScreen(): boolean;
  isKiosk(): boolean;
  setFullScreen(on: boolean): void;
  setKiosk(on: boolean): void;
}

export interface WindowControlOptions<Timer> {
  os: OsFamily;
  /** Tells the renderer someone tried to close the app. */
  notifyCloseRequest: (request: CloseRequest) => void;
  setTimeout: (callback: () => void, ms: number) => Timer;
  clearTimeout: (timer: Timer) => void;
  ackTimeoutMs?: number;
}

/**
 * Fullscreen, kiosk lock, and closing for the main window. Every close attempt goes to the
 * renderer, which answers at once, saves unsaved work, and calls quit; under kiosk lock it asks
 * the parent gate first. A page's beforeunload cannot do this, because Chromium ignores a
 * cancelled unload on a page nobody has clicked. The app closes when the renderer calls quit, or
 * when it does not answer in time, because a hung app must still close.
 */
export function createWindowControl<Timer>(window: LockableWindow, options: WindowControlOptions<Timer>) {
  const ackTimeoutMs = options.ackTimeoutMs ?? CLOSE_ACK_TIMEOUT_MS;
  let kioskLock = false;
  let closeAllowed = false;
  let pendingAck: Timer | undefined;
  /** Set once the system is shutting down. No answer from the renderer stops this clock. */
  let shutdownDeadline: Timer | undefined;

  function clearPending(): void {
    if (pendingAck === undefined) return;
    options.clearTimeout(pendingAck);
    pendingAck = undefined;
  }

  function finishClosing(): void {
    closeAllowed = true;
    clearPending();
    if (shutdownDeadline !== undefined) options.clearTimeout(shutdownDeadline);
  }

  function allowClose(): void {
    finishClosing();
    if (!window.isDestroyed()) window.close();
  }

  function forceClose(): void {
    finishClosing();
    if (!window.isDestroyed()) window.destroy();
  }

  window.on('close', (event) => {
    if (closeAllowed) return;
    event.preventDefault();
    // The renderer is already saving for the shutdown.
    if (shutdownDeadline !== undefined) return;
    options.notifyCloseRequest({ kioskLock });
    // Each attempt needs a fresh answer, so a renderer that answered once and then hung
    // still lets the next attempt through.
    clearPending();
    pendingAck = options.setTimeout(forceClose, ackTimeoutMs);
  });

  // macOS kiosk mode would disable Force Quit, the Apple menu, and switching apps, which leaves a
  // family with no way out of a stuck app. So the lock there is fullscreen plus the close gate.
  window.on('leave-full-screen', () => {
    if (options.os === 'mac' && kioskLock && !closeAllowed) window.setFullScreen(true);
  });

  function state(): WindowState {
    return { fullscreen: window.isFullScreen() || window.isKiosk(), kioskLock };
  }

  return {
    getState: state,

    setFullscreen(on: boolean): WindowState {
      // Kiosk lock keeps the window fullscreen until the lock is turned off.
      if (!kioskLock) window.setFullScreen(on);
      return state();
    },

    setKioskLock(on: boolean): WindowState {
      kioskLock = on;
      if (options.os === 'mac') window.setFullScreen(on);
      else window.setKiosk(on);
      if (!on) clearPending();
      return state();
    },

    /** The renderer is alive and showing the parent gate. */
    acknowledgeCloseRequest(): void {
      clearPending();
    },

    /** The renderer confirmed the quit. */
    allowClose,

    /**
     * The system is shutting down or ending the session. The renderer saves and quits with no
     * parent gate, and the window closes after two seconds either way.
     */
    shutdown(): void {
      if (shutdownDeadline !== undefined || closeAllowed || window.isDestroyed()) return;
      clearPending();
      shutdownDeadline = options.setTimeout(forceClose, SHUTDOWN_TIMEOUT_MS);
      options.notifyCloseRequest({ kioskLock: false });
    },

    /** Whether a close or a shutdown is waiting on the renderer. */
    isClosing: () => closeAllowed || pendingAck !== undefined || shutdownDeadline !== undefined,

    /** The renderer is gone or hung, or time is up. */
    forceClose,
  };
}
