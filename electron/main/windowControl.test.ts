import { describe, expect, it } from 'vitest';
import type { CloseRequest, OsFamily } from '../../src/core/platform/bridge.ts';
import { createWindowControl, type LockableWindow } from './windowControl.ts';

/** A window that records what happens to it. A close goes through its close listeners first. */
function fakeWindow() {
  const listeners = new Map<string, (event: { preventDefault(): void }) => void>();
  const state = { fullscreen: false, kiosk: false, closed: false, destroyed: false };
  const window: LockableWindow = {
    on: (event: string, listener: (event: { preventDefault(): void }) => void) => {
      listeners.set(event, listener);
    },
    close: () => {
      let prevented = false;
      listeners.get('close')?.({ preventDefault: () => void (prevented = true) });
      if (!prevented) state.closed = true;
    },
    destroy: () => {
      state.closed = true;
      state.destroyed = true;
    },
    isDestroyed: () => state.closed,
    isFullScreen: () => state.fullscreen,
    isKiosk: () => state.kiosk,
    setFullScreen: (on) => void (state.fullscreen = on),
    setKiosk: (on) => void (state.kiosk = on),
  };
  /** The system leaving fullscreen on its own, as the green button does on macOS. */
  const leaveFullScreen = () => {
    state.fullscreen = false;
    listeners.get('leave-full-screen')?.({ preventDefault: () => undefined });
  };
  return { window, state, leaveFullScreen };
}

/** Timers that run only when the test says time has passed. */
function manualTimers() {
  let next = 1;
  const pending = new Map<number, { run: () => void; at: number }>();
  let now = 0;
  return {
    setTimeout: (run: () => void, ms: number) => {
      const id = next++;
      pending.set(id, { run, at: now + ms });
      return id;
    },
    clearTimeout: (id: number) => void pending.delete(id),
    advance(ms: number) {
      now += ms;
      for (const [id, timer] of pending) {
        if (timer.at <= now) {
          pending.delete(id);
          timer.run();
        }
      }
    },
    pendingCount: () => pending.size,
  };
}

function setup(os: OsFamily = 'linux') {
  const { window, state, leaveFullScreen } = fakeWindow();
  const timers = manualTimers();
  const notices: string[] = [];
  const control = createWindowControl(window, {
    os,
    notifyCloseRequest: (request: CloseRequest) => notices.push(request.kioskLock ? 'kiosk close' : 'close'),
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
    ackTimeoutMs: 3_000,
  });
  return { window, state, timers, notices, control, leaveFullScreen };
}

describe('window control', () => {
  // Without kiosk lock the renderer still gets the close, so it can save unsaved work first.
  it('holds a close without kiosk lock too, and closes once the renderer confirms', () => {
    const { window, state, timers, notices, control } = setup();
    window.close();
    expect(state.closed).toBe(false);
    expect(notices).toEqual(['close']);
    control.acknowledgeCloseRequest();
    timers.advance(60_000);
    expect(state.closed).toBe(false);
    control.allowClose();
    expect(state).toMatchObject({ closed: true, destroyed: false });
  });

  it('destroys an unlocked window whose renderer does not answer in time', () => {
    const { window, state, timers } = setup();
    window.close();
    timers.advance(2_999);
    expect(state.closed).toBe(false);
    timers.advance(1);
    expect(state).toMatchObject({ closed: true, destroyed: true });
  });

  it('holds a close while locked, tells the renderer, and closes after the answer timeout', () => {
    const { window, state, timers, notices, control } = setup();
    control.setKioskLock(true);
    window.close();
    expect(state.closed).toBe(false);
    expect(notices).toEqual(['kiosk close']);
    timers.advance(2_999);
    expect(state.closed).toBe(false);
    timers.advance(1);
    // Destroyed, not closed, because a hung page never finishes its unload handlers.
    expect(state).toMatchObject({ closed: true, destroyed: true });
  });

  it('keeps the app open once the renderer answers, until it confirms the quit', () => {
    const { window, state, timers, control } = setup();
    control.setKioskLock(true);
    window.close();
    control.acknowledgeCloseRequest();
    timers.advance(60_000);
    expect(state.closed).toBe(false);
    control.allowClose();
    expect(state).toMatchObject({ closed: true, destroyed: false });
  });

  it('force-closes a locked window at once, for a crashed renderer or a system shutdown', () => {
    const { state, timers, control } = setup();
    control.setKioskLock(true);
    control.forceClose();
    expect(state).toMatchObject({ closed: true, destroyed: true });
    expect(timers.pendingCount()).toBe(0);
  });

  it('needs a fresh answer for every close attempt, so a renderer that hangs later still closes', () => {
    const { window, state, timers, notices, control } = setup();
    control.setKioskLock(true);
    window.close();
    control.acknowledgeCloseRequest();
    window.close();
    expect(notices).toHaveLength(2);
    timers.advance(3_000);
    expect(state.closed).toBe(true);
  });

  it('runs one timer for repeated attempts', () => {
    const { window, timers, control } = setup();
    control.setKioskLock(true);
    window.close();
    window.close();
    expect(timers.pendingCount()).toBe(1);
  });

  it('drops a pending close when the lock turns off', () => {
    const { window, state, timers, notices, control } = setup();
    control.setKioskLock(true);
    window.close();
    control.setKioskLock(false);
    timers.advance(3_000);
    expect(state.closed).toBe(false);
    // The next attempt asks the renderer again, now without the parent gate.
    window.close();
    expect(notices).toEqual(['kiosk close', 'close']);
  });

  it('reports kiosk lock as fullscreen and keeps it fullscreen until unlocked', () => {
    const { state, control } = setup();
    expect(control.setKioskLock(true)).toEqual({ fullscreen: true, kioskLock: true });
    expect(control.setFullscreen(false)).toEqual({ fullscreen: true, kioskLock: true });
    expect(state.fullscreen).toBe(false);
    expect(control.setKioskLock(false)).toEqual({ fullscreen: false, kioskLock: false });
    expect(control.setFullscreen(true)).toEqual({ fullscreen: true, kioskLock: false });
  });

  // Kiosk mode on macOS disables Force Quit, the Apple menu, and switching to another app.
  it('locks macOS with fullscreen only, never kiosk mode', () => {
    const { state, control } = setup('mac');
    expect(control.setKioskLock(true)).toEqual({ fullscreen: true, kioskLock: true });
    expect(state.kiosk).toBe(false);
    expect(control.setKioskLock(false)).toEqual({ fullscreen: false, kioskLock: false });
  });

  it('returns a locked macOS window to fullscreen, and leaves an unlocked one alone', () => {
    const { state, control, leaveFullScreen } = setup('mac');
    control.setKioskLock(true);
    leaveFullScreen();
    expect(state.fullscreen).toBe(true);
    control.setKioskLock(false);
    leaveFullScreen();
    expect(state.fullscreen).toBe(false);
  });

  it.each([false, true])('saves and quits without the gate when the system shuts down, locked %s', (locked) => {
    const { state, timers, notices, control } = setup();
    control.setKioskLock(locked);
    control.shutdown();
    expect(notices).toEqual(['close']);
    control.acknowledgeCloseRequest();
    expect(state.closed).toBe(false);
    control.allowClose();
    expect(state).toMatchObject({ closed: true, destroyed: false });
    expect(timers.pendingCount()).toBe(0);
  });

  it('forces the close two seconds into a shutdown, even after the renderer answered', () => {
    const { window, state, timers, notices, control } = setup();
    control.shutdown();
    control.acknowledgeCloseRequest();
    // The system asks again while the save runs. It neither restarts the clock nor asks twice.
    timers.advance(1_000);
    control.shutdown();
    window.close();
    expect(notices).toEqual(['close']);
    timers.advance(999);
    expect(state.closed).toBe(false);
    timers.advance(1);
    expect(state).toMatchObject({ closed: true, destroyed: true });
  });

  it('knows when the family is already leaving', () => {
    const { window, control } = setup();
    expect(control.isClosing()).toBe(false);
    window.close();
    expect(control.isClosing()).toBe(true);
    control.acknowledgeCloseRequest();
    expect(control.isClosing()).toBe(false);
    control.shutdown();
    control.acknowledgeCloseRequest();
    expect(control.isClosing()).toBe(true);
  });
});
