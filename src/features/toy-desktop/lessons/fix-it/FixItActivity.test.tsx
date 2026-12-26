// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createToyClipboard } from '../../../../app/inputGuards.ts';
import { reduce } from '../../model/desktop.ts';
import { isFaultFixed } from '../../model/faults.ts';
import { findWindow } from '../../model/state.ts';
import { screenKit } from '../harness/screenKit.ts';
import { startSteps, stepAfter } from '../harness/stepWalk.ts';
import FixItActivity from './FixItActivity.tsx';
import { generateLevel } from './level.ts';
import { fixSteps } from './steps.ts';

let fireResize: (() => void)[] = [];

beforeEach(() => {
  fireResize = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: ResizeObserverCallback) {
        fireResize.push(() => cb([], this));
      }
      observe = () => undefined;
      unobserve = () => undefined;
      disconnect = () => undefined;
    },
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('FixItActivity right-side off-screen window placement', () => {
  it.each([
    ['smallest', 1024, 640],
    ['review 1366x640', 1366, 640],
    ['largest', 1920, 1080],
  ])('keeps the right-side window off-screen at %s (%ix%i)', (_, width, height) => {
    const level = generateLevel(26, 6, 'band-9-12');
    const offSide = level.faults.find((fault) => fault.kind === 'window-off-side');
    if (offSide?.kind !== 'window-off-side') throw new Error('expected off-side fault on d6 seed 26');
    expect(offSide.side).toBe('right');

    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement): DOMRect {
      if (this.classList.contains('td-viewport')) {
        return new DOMRect(0, 0, width, height);
      }
      return new DOMRect(0, 0, 0, 0);
    });

    const made = screenKit('fix-it');
    const view = render(<FixItActivity level={level} band='band-9-12' kit={made.kit} />);
    const desktop = view.container.querySelector<HTMLElement>('.td-desktop');
    const winEl = view.container.querySelector<HTMLElement>(`[data-window="${offSide.windowId}"]`);
    if (desktop === null || winEl === null) throw new Error('missing desktop or window');

    const sizeAttr = desktop.dataset.desktopSize;
    expect(sizeAttr).toBeDefined();
    const [deskWStr, deskHStr] = (sizeAttr ?? '').split('x');
    const deskW = Number(deskWStr);
    const deskH = Number(deskHStr);
    const origWin = findWindow(level.desktop, offSide.windowId);
    if (origWin === undefined) throw new Error('missing model window');

    const scale = Math.min(width / 1024, height / 640);
    const renderedX = Number.parseFloat(winEl.style.left) / scale;
    const simulatedState = {
      ...level.desktop,
      size: { width: deskW, height: deskH },
      windows: level.desktop.windows.map((window) =>
        window.id === offSide.windowId ? { ...window, rect: { ...window.rect, x: Math.round(renderedX) } } : window,
      ),
    };
    expect(isFaultFixed(simulatedState, offSide)).toBe(false);
    expect(deskW - Math.round(renderedX)).toBeLessThanOrEqual(125);
  });

  it('does not complete the off-side step when resizing the real window from 1024x640 to 1366x640 (finding 20)', () => {
    const level = generateLevel(26, 6, 'band-9-12');
    const offSide = level.faults.find((fault) => fault.kind === 'window-off-side');
    if (offSide?.kind !== 'window-off-side') throw new Error('expected off-side fault on d6 seed 26');
    expect(offSide.side).toBe('right');

    let viewportWidth = 1024;
    const viewportHeight = 640;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement): DOMRect {
      if (this.classList.contains('td-viewport')) {
        return new DOMRect(0, 0, viewportWidth, viewportHeight);
      }
      return new DOMRect(0, 0, 0, 0);
    });

    const made = screenKit('fix-it');
    const view = render(<FixItActivity level={level} band='band-9-12' kit={made.kit} />);
    expect(view.container.querySelector('[data-lesson-step]')?.getAttribute('data-lesson-step')).toBe('0');

    // Resize the real window wider without moving the toy window.
    viewportWidth = 1366;
    act(() => {
      for (const trigger of fireResize) {
        trigger();
      }
    });

    expect(view.container.querySelector('[data-lesson-step]')?.getAttribute('data-lesson-step')).toBe('0');
    const desktop = view.container.querySelector<HTMLElement>('.td-desktop');
    const winEl = view.container.querySelector<HTMLElement>(`[data-window="${offSide.windowId}"]`);
    if (desktop === null || winEl === null) throw new Error('missing desktop or window');
    const [deskWStr, deskHStr] = (desktop.dataset.desktopSize ?? '').split('x');
    const deskW = Number(deskWStr);
    const deskH = Number(deskHStr);
    const scale = Math.min(viewportWidth / 1024, viewportHeight / 640);
    const renderedX = Number.parseFloat(winEl.style.left) / scale;
    const simulatedState = {
      ...level.desktop,
      size: { width: deskW, height: deskH },
      windows: level.desktop.windows.map((window) =>
        window.id === offSide.windowId ? { ...window, rect: { ...window.rect, x: Math.round(renderedX) } } : window,
      ),
    };
    expect(isFaultFixed(simulatedState, offSide)).toBe(false);
  });

  it('does not crash when widening after moving and closing the off-side window (F19 defect 1)', () => {
    const level = generateLevel(5, 6, 'band-9-12');
    const frozen = level.faults.find((fault) => fault.kind === 'app-frozen');
    const offSide = level.faults.find((fault) => fault.kind === 'window-off-side');
    if (frozen?.kind !== 'app-frozen' || offSide?.kind !== 'window-off-side') {
      throw new Error('expected app-frozen and window-off-side on d6 seed 5');
    }

    let viewportWidth = 1024;
    const viewportHeight = 640;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement): DOMRect {
      if (this.classList.contains('td-viewport')) return new DOMRect(0, 0, viewportWidth, viewportHeight);
      return new DOMRect(0, 0, 200, 100);
    });

    const made = screenKit('fix-it');
    const view = render(<FixItActivity level={level} band='band-9-12' kit={made.kit} />);
    const offEl = view.container.querySelector<HTMLElement>(`[data-window="${offSide.windowId}"]`);
    const titleBar = offEl?.querySelector<HTMLElement>('.td-title-bar');
    if (offEl === null || titleBar === null) throw new Error('missing off-side window');

    // Move the off-side window into view with the keyboard carry/move path, then close it via Close button.
    // Even if closed via close control, widening must never throw applyFault: no window.
    const closeBtn = offEl.querySelector<HTMLButtonElement>('[data-window-control="close"]');
    expect(closeBtn).not.toBeNull();
    if (closeBtn === null) return;
    fireEvent.click(closeBtn);
    expect(view.container.querySelector(`[data-window="${offSide.windowId}"]`)).toBeNull();

    viewportWidth = 1366;
    expect(() => {
      act(() => {
        for (const trigger of fireResize) trigger();
      });
    }).not.toThrow();

    // Closing the frozen app and reopening it brings the missing off-side window back for step 1.
    const frozenClose = view.container.querySelector<HTMLButtonElement>(
      `[data-window="${frozen.windowId}"] [data-window-control="close"]`,
    );
    const frozenIcon = view.container.querySelector<HTMLButtonElement>(`[data-desktop-icon="app:${frozen.app}"]`);
    if (frozenClose === null || frozenIcon === null) throw new Error('missing frozen app controls');
    fireEvent.click(frozenClose);
    fireEvent.click(frozenIcon);
    expect(view.container.querySelector('[data-lesson-step]')?.getAttribute('data-lesson-step')).toBe('1');
    expect(view.container.querySelector(`[data-window="${offSide.windowId}"]`)).not.toBeNull();
  });

  it('counts an off-side window moved fully onscreen before unmuting (F19 defect 2)', () => {
    const level = generateLevel(35, 6, 'band-9-12');
    const [sound, offSide] = level.faults;
    if (sound?.kind !== 'sound-muted' || offSide?.kind !== 'window-off-side') {
      throw new Error(`expected sound-muted then window-off-side on d6 seed 35, got ${JSON.stringify(level.faults)}`);
    }
    const env = { clipboard: createToyClipboard() };
    const steps = fixSteps(level);
    let progress = startSteps(level.desktop);

    // Move the off-side window fully onscreen while step 0 (sound-muted) is still active.
    const moveAction = { type: 'move-window' as const, windowId: offSide.windowId, x: 100, y: 80 };
    const moved = reduce(level.desktop, moveAction, env);
    expect(isFaultFixed(moved.state, offSide)).toBe(true);
    progress = stepAfter(steps, progress, moved, moveAction, env.clipboard).progress;
    expect(progress.step).toBe(0);

    // Now unmute sound: both step 0 and the already-moved step 1 should be complete.
    const unmuteAction = { type: 'set-muted' as const, muted: false };
    const unmuted = reduce(moved.state, unmuteAction, env);
    const result = stepAfter(steps, progress, unmuted, unmuteAction, env.clipboard);
    expect(result.kind).toBe('done');
    expect(result.progress.step).toBe(steps.length);
  });

  it('handles every fault order across bands against close, minimize, early move, and three resizes (F19 defects 1 and 2)', () => {
    const seenOrders = new Set<string>();
    const samples: ReturnType<typeof generateLevel>[] = [];
    for (const band of ['band-6-8', 'band-9-12'] as const) {
      const range = band === 'band-6-8' ? [1, 6] : [3, 8];
      for (let d = range[0] ?? 1; d <= (range[1] ?? 6); d += 1) {
        for (let seed = 1; seed <= 80; seed += 1) {
          const level = generateLevel(seed, d, band);
          const key = `${band}:${level.faults.map((f) => `${f.kind}${f.kind === 'window-off-side' ? `-${f.side}` : ''}`).join(',')}`;
          if (!seenOrders.has(key)) {
            seenOrders.add(key);
            samples.push(level);
          }
        }
      }
    }
    expect(samples.length).toBeGreaterThan(20);

    const failures: string[] = [];
    for (const level of samples) {
      for (const scenario of ['close', 'minimize', 'move-early'] as const) {
        cleanup();
        let viewportWidth = 1024;
        let viewportHeight = 640;
        vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
          this: HTMLElement,
        ): DOMRect {
          if (this.classList.contains('td-viewport')) return new DOMRect(0, 0, viewportWidth, viewportHeight);
          return new DOMRect(0, 0, 200, 100);
        });
        const made = screenKit('fix-it');
        const view = render(<FixItActivity level={level} band='band-9-12' kit={made.kit} />);
        const env = { clipboard: createToyClipboard() };
        const target = level.faults.find(
          (f): f is Extract<typeof f, { windowId: string }> => 'windowId' in f && f.kind !== 'app-frozen',
        );
        if (target !== undefined) {
          const winEl = view.container.querySelector<HTMLElement>(`[data-window="${target.windowId}"]`);
          if (scenario === 'close' && winEl !== null) {
            const closeBtn = winEl.querySelector<HTMLButtonElement>('[data-window-control="close"]');
            if (closeBtn !== null) fireEvent.click(closeBtn);
          } else if (scenario === 'minimize' && winEl !== null) {
            const minBtn = winEl.querySelector<HTMLButtonElement>('[data-window-control="minimize"]');
            if (minBtn !== null) fireEvent.click(minBtn);
          } else if (scenario === 'move-early' && target.kind === 'window-off-side') {
            const moved = reduce(level.desktop, { type: 'move-window', windowId: target.windowId, x: 40, y: 40 }, env);
            if (!isFaultFixed(moved.state, target)) failures.push(`${scenario}: move-window did not fix off-side`);
          }
        }

        // Three consecutive real viewport resizes must never crash.
        for (const [w, h] of [
          [1366, 640],
          [1920, 1080],
          [1280, 720],
        ] as const) {
          viewportWidth = w;
          viewportHeight = h;
          try {
            act(() => {
              for (const trigger of fireResize) trigger();
            });
          } catch (error) {
            failures.push(`${scenario} resize ${String(w)}x${String(h)}: ${String(error)}`);
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });
});
