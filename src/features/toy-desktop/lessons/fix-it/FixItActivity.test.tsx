// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isFaultFixed } from '../../model/faults.ts';
import { findWindow } from '../../model/state.ts';
import { screenKit } from '../harness/screenKit.ts';
import FixItActivity from './FixItActivity.tsx';
import { generateLevel } from './level.ts';

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = () => undefined;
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
});
