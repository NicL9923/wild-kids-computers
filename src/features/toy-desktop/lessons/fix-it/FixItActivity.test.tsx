// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { roundSeed } from '../../../../core/activityKit/random.ts';
import { isFaultFixed } from '../../model/faults.ts';
import { findWindow } from '../../model/state.ts';
import { LESSON_DONE_PAUSE_MS } from '../harness/LessonDesktop.tsx';
import { screenKit } from '../harness/screenKit.ts';
import activity from './activity.ts';
import FixItActivity from './FixItActivity.tsx';
import { DIFFICULTY, generateLevel } from './level.ts';

function windowsUsed(kind: (typeof DIFFICULTY)[number]['kinds'][number]): number {
  return kind === 'sound-muted' || kind === 'battery-low' ? 0 : kind === 'window-behind' ? 2 : 1;
}

function orderKey(band: 'band-6-8' | 'band-9-12', faults: ReturnType<typeof generateLevel>['faults']): string {
  return `${band}:${faults.map((f) => `${f.kind}${f.kind === 'window-off-side' ? `-${f.side}` : ''}`).join(',')}`;
}

/** The window a scenario closes, minimizes, or moves. A frozen app only waits. */
function windowFault(level: ReturnType<typeof generateLevel>) {
  return level.faults.find(
    (fault): fault is Extract<typeof fault, { windowId: string }> => 'windowId' in fault && fault.kind !== 'app-frozen',
  );
}

function mockDesktopRects(getSize: () => { width: number; height: number }): void {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement): DOMRect {
    if (this.style.visibility === 'hidden') return new DOMRect(0, 0, 0, 0);
    const { width, height } = getSize();
    if (this.classList.contains('td-viewport') || this.classList.contains('td-desktop')) {
      return new DOMRect(0, 0, width, height);
    }
    const win = this.closest<HTMLElement>('[data-window]');
    if (win !== null) {
      const left = Number.parseFloat(win.style.left) || 0;
      const top = Number.parseFloat(win.style.top) || 0;
      const winW = Number.parseFloat(win.style.width) || 460;
      const winH = Number.parseFloat(win.style.height) || 290;
      if (this.classList.contains('td-title-bar') || this.classList.contains('td-title')) {
        return new DOMRect(left, top, winW, 44);
      }
      return new DOMRect(left, top, winW, winH);
    }
    return new DOMRect(0, 0, 200, 100);
  });
}

function dragTitleBar(container: HTMLElement, windowId: string, toX: number, toY: number, pointerId = 1): void {
  const winEl = container.querySelector<HTMLElement>(`[data-window="${windowId}"]`);
  const title = winEl?.querySelector<HTMLElement>('button.td-title') ?? null;
  if (winEl === null || title === null) throw new Error(`missing title handle for ${windowId}`);
  const desktop = container.querySelector<HTMLElement>('.td-desktop');
  const deskRect = desktop?.getBoundingClientRect() ?? new DOMRect(0, 0, 1024, 640);
  const titleRect = title.getBoundingClientRect();
  const visibleLeft = Math.max(deskRect.left, titleRect.left);
  const visibleRight = Math.min(deskRect.right, titleRect.right);
  const startX = visibleRight > visibleLeft ? (visibleLeft + visibleRight) / 2 : titleRect.left + 20;
  const startY = titleRect.top + Math.min(20, Math.max(1, titleRect.height / 2));
  const grabOffsetX = startX - (Number.parseFloat(winEl.style.left) || 0);
  const grabOffsetY = startY - (Number.parseFloat(winEl.style.top) || 0);
  fireEvent.pointerDown(title, { clientX: startX, clientY: startY, button: 0, buttons: 1, pointerId });
  fireEvent.pointerMove(window, {
    clientX: toX + grabOffsetX,
    clientY: toY + grabOffsetY,
    button: 0,
    buttons: 1,
    pointerId,
  });
  fireEvent.pointerUp(window, {
    clientX: toX + grabOffsetX,
    clientY: toY + grabOffsetY,
    button: 0,
    buttons: 0,
    pointerId,
  });
}

function finishRemainingFaults(
  container: HTMLElement,
  faults: ReturnType<typeof generateLevel>['faults'],
  startStep = 0,
): void {
  for (let i = startStep; i < faults.length; i += 1) {
    const fault = faults[i];
    if (fault === undefined) continue;
    const stepNow = Number(container.querySelector('[data-lesson-step]')?.getAttribute('data-lesson-step') ?? '-1');
    if (stepNow > i) continue;
    if (fault.kind === 'sound-muted') {
      const btn = container.querySelector<HTMLButtonElement>('[data-highlight-key="system-sound"]');
      if (btn !== null) fireEvent.click(btn);
    } else if (fault.kind === 'battery-low') {
      const btn = container.querySelector<HTMLButtonElement>('[data-highlight-key="plug-charger"]');
      if (btn !== null) fireEvent.click(btn);
    } else if (fault.kind === 'app-frozen') {
      const closeBtn = container.querySelector<HTMLButtonElement>(
        `[data-window="${fault.windowId}"] [data-window-control="close"]`,
      );
      const iconBtn = container.querySelector<HTMLButtonElement>(`[data-desktop-icon="app:${fault.app}"]`);
      if (closeBtn !== null) fireEvent.click(closeBtn);
      if (iconBtn !== null) fireEvent.click(iconBtn);
    } else if (
      fault.kind === 'window-minimized' ||
      fault.kind === 'window-behind' ||
      fault.kind === 'wrong-app-in-front'
    ) {
      const taskBtn = container.querySelector<HTMLButtonElement>(`[data-task-window="${fault.windowId}"]`);
      if (taskBtn !== null) fireEvent.click(taskBtn);
    } else if (fault.kind === 'window-off-side') {
      const taskBtn = container.querySelector<HTMLButtonElement>(`[data-task-window="${fault.windowId}"]`);
      if (taskBtn?.dataset.minimized === 'true') fireEvent.click(taskBtn);
      dragTitleBar(container, fault.windowId, 80, 60, 10 + i);
    }
  }
}

let fireResize: (() => void)[] = [];

beforeEach(() => {
  fireResize = [];
  if (typeof Element.prototype.scrollIntoView !== 'function') {
    Element.prototype.scrollIntoView = () => undefined;
  }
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
    const view = render(<FixItActivity level={level} band={asLookBand('band-9-12')} kit={made.kit} />);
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
    const view = render(<FixItActivity level={level} band={asLookBand('band-9-12')} kit={made.kit} />);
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

    let viewport = { width: 1024, height: 640 };
    mockDesktopRects(() => viewport);

    const made = screenKit('fix-it');
    const view = render(<FixItActivity level={level} band={asLookBand('band-9-12')} kit={made.kit} />);
    const offEl = view.container.querySelector<HTMLElement>(`[data-window="${offSide.windowId}"]`);
    if (offEl === null) throw new Error('missing off-side window');
    const beforeLeft = offEl.style.left;

    // Move the off-side window into view via its title bar, assert it moved, then close it.
    dragTitleBar(view.container, offSide.windowId, 120, 80, 1);
    expect(view.container.querySelector<HTMLElement>(`[data-window="${offSide.windowId}"]`)?.style.left).not.toBe(
      beforeLeft,
    );
    const closeBtn = view.container.querySelector<HTMLButtonElement>(
      `[data-window="${offSide.windowId}"] [data-window-control="close"]`,
    );
    expect(closeBtn).not.toBeNull();
    if (closeBtn === null) return;
    fireEvent.click(closeBtn);
    expect(view.container.querySelector(`[data-window="${offSide.windowId}"]`)).toBeNull();

    viewport = { width: 1366, height: 640 };
    expect(() => {
      act(() => {
        for (const trigger of fireResize) trigger();
      });
    }).not.toThrow();

    // Closing and reopening the frozen app brings the missing off-side window back for step 1.
    const frozenClose = view.container.querySelector<HTMLButtonElement>(
      `[data-window="${frozen.windowId}"] [data-window-control="close"]`,
    );
    const frozenIcon = view.container.querySelector<HTMLButtonElement>(`[data-desktop-icon="app:${frozen.app}"]`);
    if (frozenClose === null || frozenIcon === null) throw new Error('missing frozen app controls');
    fireEvent.click(frozenClose);
    fireEvent.click(frozenIcon);
    expect(view.container.querySelector('[data-lesson-step]')?.getAttribute('data-lesson-step')).toBe('1');
    expect(view.container.querySelector(`[data-window="${offSide.windowId}"]`)).not.toBeNull();

    finishRemainingFaults(view.container, level.faults, 1);
    act(() => made.scheduler.advance(LESSON_DONE_PAUSE_MS));
    expect(made.heard.rounds).toBe(1);
  });

  it('counts an off-side window moved fully onscreen before unmuting (F19 defect 2)', () => {
    const level = generateLevel(35, 6, 'band-9-12');
    const [sound, offSide] = level.faults;
    if (sound?.kind !== 'sound-muted' || offSide?.kind !== 'window-off-side') {
      throw new Error(`expected sound-muted then window-off-side on d6 seed 35, got ${JSON.stringify(level.faults)}`);
    }
    const viewport = { width: 1024, height: 640 };
    mockDesktopRects(() => viewport);
    const made = screenKit('fix-it');
    const view = render(<FixItActivity level={level} band={asLookBand('band-9-12')} kit={made.kit} />);
    const beforeLeft = view.container.querySelector<HTMLElement>(`[data-window="${offSide.windowId}"]`)?.style.left;

    // Move the off-side window fully onscreen while step 0 (sound-muted) is still active.
    dragTitleBar(view.container, offSide.windowId, 100, 80, 1);
    expect(view.container.querySelector<HTMLElement>(`[data-window="${offSide.windowId}"]`)?.style.left).not.toBe(
      beforeLeft,
    );
    expect(view.container.querySelector('[data-lesson-step]')?.getAttribute('data-lesson-step')).toBe('0');

    // Now unmute sound: both step 0 and the already-moved step 1 complete.
    const soundBtn = view.container.querySelector<HTMLButtonElement>('[data-highlight-key="system-sound"]');
    if (soundBtn === null) throw new Error('missing sound button');
    fireEvent.click(soundBtn);
    act(() => made.scheduler.advance(LESSON_DONE_PAUSE_MS));
    expect(made.heard.rounds).toBe(1);
  });

  type SampleBand = 'band-6-8' | 'band-9-12';
  /** One level for every order of faults a band can be given. */
  const orderSamples = (band: SampleBand) => {
    const expectedOrders = new Set<string>();
    const sampleByKey = new Map<string, ReturnType<typeof generateLevel>>();

    const collectPermutations = (
      kinds: readonly (typeof DIFFICULTY)[number]['kinds'][number][],
      count: number,
      maxWindows: number,
      chosen: (typeof DIFFICULTY)[number]['kinds'][number][],
      used: number,
    ): void => {
      if (chosen.length === count) {
        const hasFrozen = chosen.includes('app-frozen');
        const parts = chosen.map((kind) =>
          kind === 'window-off-side' ? `${kind}-${hasFrozen ? 'right' : 'left'}` : kind,
        );
        expectedOrders.add(`${band}:${parts.join(',')}`);
        return;
      }
      for (const kind of kinds) {
        if (chosen.includes(kind)) continue;
        const nextUsed = used + windowsUsed(kind);
        if (nextUsed > maxWindows) continue;
        chosen.push(kind);
        collectPermutations(kinds, count, maxWindows, chosen, nextUsed);
        chosen.pop();
      }
    };

    if (activity.kind !== 'rounds') throw new Error('fix-it is a rounds activity');
    const range = activity.difficulty[band];
    if (range === undefined) throw new Error(`missing range for ${band}`);
    for (let d = range.min; d <= range.max; d += 1) {
      const row = DIFFICULTY[d - 1];
      if (row === undefined) throw new Error(`missing DIFFICULTY row ${String(d)}`);
      collectPermutations(row.kinds, row.faults, row.windows, [], 0);
      for (let seed = 1; seed <= 1200; seed += 1) {
        const level = generateLevel(seed, d, band);
        const key = orderKey(band, level.faults);
        if (!sampleByKey.has(key)) sampleByKey.set(key, level);
      }
    }
    return { sampleByKey, missing: [...expectedOrders].filter((key) => !sampleByKey.has(key)) };
  };

  // One test for each, so none is long enough to run out of time on a busy machine.
  it.each(
    (['band-6-8', 'band-9-12'] as const).flatMap((band) =>
      (['close', 'minimize', 'move-early'] as const).map((scenario) => ({ band, scenario })),
    ),
  )(
    'finishes every fault order for $band after $scenario and three resizes (F25)',
    ({ band, scenario }) => {
      const { sampleByKey, missing } = orderSamples(band);
      expect(missing).toEqual([]);
      const failures: string[] = [];
      let played = 0;
      for (const level of sampleByKey.values()) {
        const label = `${band}:${level.faults.map((f) => f.kind).join(',')}`;
        const target = windowFault(level);
        // Without a window for the scenario, a round only resizes. One scenario plays those.
        const applies = scenario === 'move-early' ? target?.kind === 'window-off-side' : target !== undefined;
        if (!applies && !(target === undefined && scenario === 'close')) continue;
        played += 1;
        cleanup();
        let viewport = { width: 1024, height: 640 };
        mockDesktopRects(() => viewport);
        const made = screenKit('fix-it');
        const view = render(<FixItActivity level={level} band={asLookBand(band)} kit={made.kit} />);
        if (target !== undefined) {
          const taskBtn = () =>
            view.container.querySelector<HTMLButtonElement>(`[data-task-window="${target.windowId}"]`);
          const winEl = () => view.container.querySelector<HTMLElement>(`[data-window="${target.windowId}"]`);
          if (scenario === 'close') {
            const isStep0Target = level.faults[0] === target;
            const closeBtn = winEl()?.querySelector<HTMLButtonElement>('[data-window-control="close"]');
            if (closeBtn !== null && closeBtn !== undefined) {
              fireEvent.click(closeBtn);
              if (!isStep0Target && winEl() !== null) failures.push(`${label} close: window did not close`);
              if (isStep0Target && winEl() === null) {
                failures.push(`${label} close: step 0 window did not restore`);
              }
            }
          } else if (scenario === 'minimize') {
            const btn = taskBtn();
            if (btn !== null && btn.dataset.minimized !== 'true') {
              if (btn.getAttribute('aria-current') !== 'true') fireEvent.click(btn);
              fireEvent.click(taskBtn() ?? btn);
              if (taskBtn()?.dataset.minimized !== 'true') failures.push(`${label} minimize: window did not minimize`);
            }
          } else if (target.kind === 'window-off-side') {
            const before = winEl()?.style.left ?? '';
            dragTitleBar(view.container, target.windowId, 60, 50, 3);
            const after = winEl()?.style.left ?? '';
            if (after === before) failures.push(`${label} move-early: title bar drag did not move window`);
          }
        }

        const stepBeforeResize = view.container.querySelector('[data-lesson-step]')?.getAttribute('data-lesson-step');
        for (const [w, h] of [
          [1366, 640],
          [1920, 1080],
          [1280, 720],
        ] as const) {
          viewport = { width: w, height: h };
          try {
            act(() => {
              for (const trigger of fireResize) trigger();
            });
          } catch (error) {
            failures.push(`${label} ${scenario} resize ${String(w)}x${String(h)}: ${String(error)}`);
          }
        }
        const stepAfterResize = view.container.querySelector('[data-lesson-step]')?.getAttribute('data-lesson-step');
        if (stepAfterResize !== stepBeforeResize) {
          failures.push(
            `${label} ${scenario}: resize changed step ${String(stepBeforeResize)} -> ${String(stepAfterResize)}`,
          );
        }
        if (target?.kind === 'window-off-side' && scenario === 'minimize') {
          const btn = view.container.querySelector<HTMLButtonElement>(`[data-task-window="${target.windowId}"]`);
          if (btn?.dataset.minimized === 'true') fireEvent.click(btn);
          const afterRestore = view.container.querySelector('[data-lesson-step]')?.getAttribute('data-lesson-step');
          if (afterRestore !== stepBeforeResize) {
            failures.push(`${label} minimize: restore alone completed step ${String(stepBeforeResize)}`);
          }
        }

        try {
          finishRemainingFaults(view.container, level.faults, 0);
          act(() => made.scheduler.advance(LESSON_DONE_PAUSE_MS));
          if (made.heard.rounds !== 1) failures.push(`${label} ${scenario}: round did not finish`);
        } catch (error) {
          failures.push(`${label} ${scenario} finish: ${String(error)}`);
        }
      }
      expect(played).toBeGreaterThan(0);
      expect(failures).toEqual([]);
    },
    60_000,
  );

  it('keeps an untouched minimized off-side window off the edge across resize and restore (F22)', () => {
    const level = generateLevel(26, 6, 'band-9-12');
    const offSide = level.faults.find((fault) => fault.kind === 'window-off-side');
    if (offSide?.kind !== 'window-off-side') throw new Error('expected off-side fault on d6 seed 26');

    let viewport = { width: 1024, height: 640 };
    mockDesktopRects(() => viewport);

    const made = screenKit('fix-it');
    const view = render(<FixItActivity level={level} band={asLookBand('band-9-12')} kit={made.kit} />);
    const taskBtn = () => view.container.querySelector<HTMLButtonElement>(`[data-task-window="${offSide.windowId}"]`);
    const btn = taskBtn();
    if (btn === null) throw new Error('missing task strip button');

    if (btn.getAttribute('aria-current') !== 'true') fireEvent.click(btn);
    fireEvent.click(taskBtn() ?? btn);
    expect(taskBtn()?.dataset.minimized).toBe('true');

    viewport = { width: 1366, height: 640 };
    act(() => {
      for (const trigger of fireResize) trigger();
    });
    expect(taskBtn()?.dataset.minimized).toBe('true');
    expect(view.container.querySelector('[data-lesson-step]')?.getAttribute('data-lesson-step')).toBe('0');

    const restoreBtn = taskBtn();
    if (restoreBtn === null) throw new Error('missing task strip button');
    fireEvent.click(restoreBtn);
    expect(taskBtn()?.dataset.minimized).toBe('false');
    expect(view.container.querySelector('[data-lesson-step]')?.getAttribute('data-lesson-step')).toBe('0');
    const winEl = view.container.querySelector<HTMLElement>(`[data-window="${offSide.windowId}"]`);
    if (winEl === null) throw new Error('missing restored window');
    const leftAfterRestore = Number.parseFloat(winEl.style.left);
    expect(viewport.width - leftAfterRestore).toBeLessThanOrEqual(125);

    finishRemainingFaults(view.container, level.faults, 0);
    act(() => made.scheduler.advance(LESSON_DONE_PAUSE_MS));
    expect(made.heard.rounds).toBe(1);
  });

  it('keeps a partially moved minimized off-side window where the child put it across a 1px widen (F25 finding 2)', () => {
    const level = generateLevel(26, 6, 'band-6-8');
    const offSide = level.faults.find((fault) => fault.kind === 'window-off-side');
    if (offSide?.kind !== 'window-off-side') throw new Error('expected off-side fault on d6 seed 26');

    let viewport = { width: 1024, height: 640 };
    mockDesktopRects(() => viewport);

    const made = screenKit('fix-it');
    const view = render(<FixItActivity level={level} band={asLookBand('band-6-8')} kit={made.kit} />);
    const winEl = () => view.container.querySelector<HTMLElement>(`[data-window="${offSide.windowId}"]`);
    const taskBtn = () => view.container.querySelector<HTMLButtonElement>(`[data-task-window="${offSide.windowId}"]`);

    dragTitleBar(view.container, offSide.windowId, 484, 544, 2);
    const draggedLeft = Number.parseFloat(winEl()?.style.left ?? '0');
    const draggedTop = Number.parseFloat(winEl()?.style.top ?? '0');
    expect(Math.round(draggedLeft)).toBe(484);
    expect(Math.round(draggedTop)).toBe(544);
    expect(view.container.querySelector('[data-lesson-step]')?.getAttribute('data-lesson-step')).toBe('0');

    // Minimize, widen by 1px (does not expose the missing bottom), and restore.
    const btn = taskBtn();
    if (btn === null) throw new Error('missing task button');
    if (btn.getAttribute('aria-current') !== 'true') fireEvent.click(btn);
    fireEvent.click(taskBtn() ?? btn);
    expect(taskBtn()?.dataset.minimized).toBe('true');

    viewport = { width: 1025, height: 640 };
    act(() => {
      for (const trigger of fireResize) trigger();
    });

    const restoreBtn = taskBtn();
    if (restoreBtn === null) throw new Error('missing restore button');
    fireEvent.click(restoreBtn);
    expect(taskBtn()?.dataset.minimized).toBe('false');
    expect(Math.round(Number.parseFloat(winEl()?.style.left ?? '0'))).toBe(484);
    expect(Math.round(Number.parseFloat(winEl()?.style.top ?? '0'))).toBe(544);
    expect(view.container.querySelector('[data-lesson-step]')?.getAttribute('data-lesson-step')).toBe('0');
  });

  it('never credits a resize-exposed window on an unrelated click (F22)', () => {
    const level = generateLevel(26, 6, 'band-9-12');
    const offSide = level.faults.find((fault) => fault.kind === 'window-off-side');
    if (offSide?.kind !== 'window-off-side') throw new Error('expected off-side fault on d6 seed 26');
    const other = level.desktop.windows.find((w) => w.id !== offSide.windowId);
    if (other === undefined) throw new Error('missing other window');

    let viewport = { width: 1024, height: 640 };
    mockDesktopRects(() => viewport);

    const made = screenKit('fix-it');
    const view = render(<FixItActivity level={level} band={asLookBand('band-9-12')} kit={made.kit} />);
    const winEl = () => view.container.querySelector<HTMLElement>(`[data-window="${offSide.windowId}"]`);
    const beforeLeft = Number.parseFloat(winEl()?.style.left ?? '0');

    // Drag w3 partially to (484, 544) on 1024x640, assert it actually moved, and confirm step 0 stays open.
    dragTitleBar(view.container, offSide.windowId, 484, 544, 2);
    const movedLeft = Number.parseFloat(winEl()?.style.left ?? '0');
    const movedTop = Number.parseFloat(winEl()?.style.top ?? '0');
    expect(movedLeft).not.toBe(beforeLeft);
    expect(Math.round(movedTop)).toBeGreaterThanOrEqual(500);
    expect(view.container.querySelector('[data-lesson-step]')?.getAttribute('data-lesson-step')).toBe('0');

    // Grow viewport height to 900: window must be kept off its edge, not left fully visible.
    viewport = { width: 1024, height: 900 };
    act(() => {
      for (const trigger of fireResize) trigger();
    });
    const afterResizeLeft = Number.parseFloat(winEl()?.style.left ?? '0');
    expect(viewport.width - afterResizeLeft).toBeLessThanOrEqual(125);

    // Clicking another window must NOT credit step 0.
    const otherTask = view.container.querySelector<HTMLButtonElement>(`[data-task-window="${other.id}"]`);
    if (otherTask === null) throw new Error('missing other task button');
    fireEvent.click(otherTask);
    expect(view.container.querySelector('[data-lesson-step]')?.getAttribute('data-lesson-step')).toBe('0');

    finishRemainingFaults(view.container, level.faults, 0);
    act(() => made.scheduler.advance(LESSON_DONE_PAUSE_MS));
    expect(made.heard.rounds).toBe(1);
  });

  it('keeps Mac control side when all windows are minimized before resize and restore (F26 finding 1)', async () => {
    const { getBridge } = await import('../../../../platform/getBridge.ts');
    const { DESKTOP_APP_TRAITS } = await import('../../../../core/platform/device.ts');
    vi.spyOn(getBridge(), 'info').mockResolvedValue({
      ...DESKTOP_APP_TRAITS,
      os: 'mac',
      appVersion: '0.5.0',
      isElectron: false,
    });
    const level = generateLevel(95, 6, 'band-6-8');
    const offSide = level.faults.find((fault) => fault.kind === 'window-off-side');
    if (offSide?.kind !== 'window-off-side') throw new Error('expected off-side fault on d6 seed 95');

    let viewport = { width: 1024, height: 680 };
    mockDesktopRects(() => viewport);
    const realGetComputedStyle = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
      const style = realGetComputedStyle(element, pseudo);
      if (element.classList.contains('td-window')) {
        return new Proxy(style, {
          get(target, prop) {
            if (prop === 'borderLeftWidth' || prop === 'borderRightWidth') return '2px';
            const value: unknown = Reflect.get(target, prop);
            return value;
          },
        });
      }
      if (element.classList.contains('td-title-bar')) {
        return new Proxy(style, {
          get(target, prop) {
            if (prop === 'paddingLeft' || prop === 'paddingRight' || prop === 'columnGap' || prop === 'gap') {
              return '4px';
            }
            const value: unknown = Reflect.get(target, prop);
            return value;
          },
        });
      }
      return style;
    });

    const made = screenKit('fix-it');
    const view = render(<FixItActivity level={level} band={asLookBand('band-6-8')} kit={made.kit} />);
    await vi.waitFor(() => {
      expect(view.container.querySelector('.td-monitor')?.getAttribute('data-os')).toBe('mac');
    });

    // Minimize every window so zero [data-window] elements exist during resize.
    const allIds = [...view.container.querySelectorAll<HTMLButtonElement>('[data-task-window]')].map(
      (b) => b.dataset.taskWindow ?? '',
    );
    for (const id of [offSide.windowId, ...allIds.filter((other) => other !== offSide.windowId)]) {
      const btn = () => view.container.querySelector<HTMLButtonElement>(`[data-task-window="${id}"]`);
      const el = btn();
      if (el === null || el.dataset.minimized === 'true') continue;
      if (el.getAttribute('aria-current') !== 'true') fireEvent.click(el);
      const again = btn();
      if (again !== null) fireEvent.click(again);
      expect(btn()?.dataset.minimized).toBe('true');
    }
    expect(view.container.querySelectorAll('[data-window]').length).toBe(0);

    // Shrink while all windows are minimized, then restore the off-side window.
    viewport = { width: 1024, height: 640 };
    act(() => {
      for (const trigger of fireResize) trigger();
    });
    const restoreBtn = view.container.querySelector<HTMLButtonElement>(`[data-task-window="${offSide.windowId}"]`);
    if (restoreBtn === null) throw new Error('missing restore button');
    fireEvent.click(restoreBtn);

    const winEl = view.container.querySelector<HTMLElement>(`[data-window="${offSide.windowId}"]`);
    if (winEl === null) throw new Error('missing restored window');
    const visibleWidth = viewport.width - Number.parseFloat(winEl.style.left);
    // Mac close button (56) + gap (4) + border (2) + padding (4) + title target (56) = 122px.
    expect(visibleWidth).toBeGreaterThanOrEqual(122);
    expect(view.container.querySelector('[data-lesson-step]')?.getAttribute('data-lesson-step')).toBe('0');
  });

  it('omits empty window controls container so no phantom flex gap shrinks the title (F26 finding 7)', () => {
    const level = generateLevel(roundSeed(28, 0), 6, 'band-6-8');
    expect(level.parts?.windowControls ?? []).toEqual([]);
    mockDesktopRects(() => ({ width: 1024, height: 640 }));
    const made = screenKit('fix-it');
    const view = render(<FixItActivity level={level} band={asLookBand('band-6-8')} kit={made.kit} />);
    expect(view.container.querySelector('.td-window-controls')).toBeNull();
  });
});
