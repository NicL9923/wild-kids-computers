// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Scheduler } from '../../../core/activityKit/scheduler.ts';
import { createScope } from '../../../core/activityKit/scope.ts';
import { DOCUMENT_HEIGHT, DOCUMENT_WIDTH } from '../../../core/paint/document.ts';
import type { ToolPoint } from '../../../core/paint/types.ts';
import { StudioCanvas, type StudioCanvasHandle, type ToolDriver } from './StudioCanvas.tsx';
import { StudioDocument } from './studioDocument.ts';

class StubImageData {
  readonly data: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
  constructor(data: Uint8ClampedArray, width: number, height: number) {
    this.data = data;
    this.width = width;
    this.height = height;
  }
}

const noopScheduler: Scheduler = {
  now: () => 0,
  monotonic: () => 0,
  setTimeout: () => () => undefined,
  setInterval: () => () => undefined,
  requestFrame: () => () => undefined,
};

function createDriver(): ToolDriver & {
  begins: ToolPoint[];
  moves: (readonly ToolPoint[])[];
  ends: number;
  cancels: number;
} {
  const begins: ToolPoint[] = [];
  const moves: (readonly ToolPoint[])[] = [];
  return {
    behavior: 'stroke',
    ringSize: 20,
    begins,
    moves,
    ends: 0,
    cancels: 0,
    cancel() {
      this.cancels += 1;
    },
    begin(at) {
      begins.push(at);
    },
    move(points) {
      moves.push(points);
    },
    end() {
      this.ends += 1;
    },
  };
}

function rectOf(left: number, top: number, width: number, height: number): DOMRect {
  return {
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
    x: left,
    y: top,
    toJSON: () => ({}),
  };
}

function setup(scheduler: Scheduler = noopScheduler, zoomable = false, moving = false) {
  const studio = new StudioDocument();
  const driver = createDriver();
  const scope = createScope(scheduler);
  const handleRef: { current: StudioCanvasHandle | null } = { current: null };
  const onPenChange = vi.fn<(down: boolean) => void>();
  const onZoomChange = vi.fn<(scale: number) => void>();
  const view = render(
    <StudioCanvas
      studio={studio}
      driver={driver}
      scope={scope}
      busy={false}
      zoomable={zoomable}
      moving={moving}
      onZoomChange={onZoomChange}
      onPenChange={onPenChange}
      handleRef={handleRef}
    />,
  );
  const frame = view.getByRole('application');
  const paint = frame.querySelector('canvas[data-layer="paint"]');
  if (!(paint instanceof HTMLCanvasElement)) throw new Error('Expected paint canvas.');
  const cursor = frame.querySelector('.wk-paint-cursor');
  if (!(cursor instanceof HTMLDivElement)) throw new Error('Expected cursor element.');
  const redraw = (next: ToolDriver) =>
    view.rerender(
      <StudioCanvas
        studio={studio}
        driver={next}
        scope={scope}
        busy={false}
        zoomable={zoomable}
        moving={moving}
        onPenChange={onPenChange}
        handleRef={handleRef}
      />,
    );
  const paperWindow = frame.parentElement;
  if (paperWindow === null) throw new Error('Expected the window on the paper.');
  vi.spyOn(paperWindow, 'getBoundingClientRect').mockReturnValue(rectOf(0, 0, 800, 500));
  return { frame, paint, cursor, driver, handleRef, scope, onPenChange, onZoomChange, redraw, ...view };
}

beforeEach(() => {
  vi.stubGlobal('ImageData', StubImageData);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
    const context = {
      putImageData: () => undefined,
      clearRect: () => undefined,
    };
    // jsdom has no 2D canvas. StudioCanvas only calls putImageData and clearRect.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    return context as unknown as CanvasRenderingContext2D;
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('StudioCanvas', () => {
  it('caches the canvas rect across pointermoves and positions the cursor with translate3d', () => {
    const { frame, paint, cursor } = setup();
    const getRect = vi.spyOn(paint, 'getBoundingClientRect').mockReturnValue(rectOf(10, 20, 800, 500));

    fireEvent.pointerDown(frame, { pointerId: 1, button: 0, clientX: 110, clientY: 120 });
    expect(getRect).toHaveBeenCalledTimes(1);
    expect(cursor.hidden).toBe(false);
    expect(cursor.style.transform).toBe('translate3d(100px, 100px, 0px)');
    expect(cursor.style.left).toBe('0px');
    expect(cursor.style.top).toBe('0px');

    fireEvent.pointerMove(frame, { pointerId: 1, clientX: 210, clientY: 170 });
    fireEvent.pointerMove(frame, { pointerId: 1, clientX: 410, clientY: 270 });
    expect(getRect).toHaveBeenCalledTimes(1);
    expect(cursor.style.transform).toBe('translate3d(400px, 250px, 0px)');
  });

  it('refreshes the cached rect on window resize and keeps cursor aligned', () => {
    const { frame, paint, cursor } = setup();
    const getRect = vi.spyOn(paint, 'getBoundingClientRect').mockReturnValue(rectOf(0, 0, 800, 500));

    fireEvent.pointerMove(frame, { pointerId: 1, clientX: 400, clientY: 250 });
    expect(cursor.style.transform).toBe('translate3d(400px, 250px, 0px)');

    getRect.mockReturnValue(rectOf(0, 0, 400, 250));
    fireEvent(window, new Event('resize'));
    expect(cursor.style.transform).toBe('translate3d(200px, 125px, 0px)');

    fireEvent.pointerMove(frame, { pointerId: 1, clientX: 200, clientY: 125 });
    expect(cursor.style.transform).toBe('translate3d(200px, 125px, 0px)');
  });

  it('clears pointerFocusing after pointerdown so later programmatic focus activates the keyboard cursor', async () => {
    const { frame, cursor, handleRef } = setup();

    fireEvent.pointerDown(frame, { pointerId: 1, button: 0, clientX: 100, clientY: 100 });
    fireEvent.pointerUp(frame, { pointerId: 1, button: 0, clientX: 100, clientY: 100 });
    await act(async () => {
      await Promise.resolve();
      handleRef.current?.focus();
    });

    expect(cursor.getAttribute('data-keyboard')).toBe('true');
  });

  it('shows no keyboard cursor when a press focuses the picture, even where the browser draws a focus ring', async () => {
    const { frame, cursor } = setup();
    // Safari can match it for a touch, after the page itself last moved the focus.
    vi.spyOn(frame, 'matches').mockImplementation((selector) => selector === ':focus-visible');

    // The browser can move the focus during the press, or in a later event of the same press.
    for (const later of [false, true]) {
      fireEvent.pointerDown(frame, { pointerId: 1, pointerType: 'touch', button: 0, clientX: 100, clientY: 100 });
      if (later) await act(async () => Promise.resolve());
      act(() => frame.focus());
      fireEvent.pointerUp(frame, { pointerId: 1, pointerType: 'touch', button: 0, clientX: 100, clientY: 100 });
      expect(document.activeElement).toBe(frame);
      expect(cursor.hasAttribute('data-keyboard')).toBe(false);
      act(() => frame.blur());
    }
  });

  it('uses synchronous cursor coordinates across rapid arrow and Space keydowns', () => {
    const { frame, driver } = setup();

    fireEvent.keyDown(frame, { key: 'ArrowRight' });
    fireEvent.keyDown(frame, { key: 'ArrowDown', shiftKey: true });
    fireEvent.keyDown(frame, { key: ' ' });

    const expected: ToolPoint = {
      x: DOCUMENT_WIDTH / 2 + 20,
      y: DOCUMENT_HEIGHT / 2 + 100,
    };
    expect(driver.begins).toEqual([expected]);
  });
});

/** A scheduler whose timeouts run when the test says so. */
function handTimers(): Scheduler & { run(): void } {
  const waiting = new Set<() => void>();
  return {
    ...noopScheduler,
    setTimeout(callback) {
      waiting.add(callback);
      return () => void waiting.delete(callback);
    },
    run() {
      for (const callback of waiting) callback();
      waiting.clear();
    },
  };
}

/** Puts the picture on screen at its own size, so screen and document pixels match. */
function onScreen(paint: HTMLCanvasElement): void {
  vi.spyOn(paint, 'getBoundingClientRect').mockReturnValue(rectOf(0, 0, DOCUMENT_WIDTH, DOCUMENT_HEIGHT));
}

const palm = { pointerId: 1, pointerType: 'touch', button: 0, clientX: 900, clientY: 800 };
const stylus = { pointerId: 2, pointerType: 'pen', button: 0, clientX: 100, clientY: 100 };

describe('a pen and a resting palm', () => {
  it('takes over from a palm that landed first, and takes back what the palm painted', () => {
    const { frame, paint, driver } = setup();
    onScreen(paint);
    fireEvent.pointerDown(frame, palm);
    fireEvent.pointerDown(frame, stylus);
    expect(driver.cancels).toBe(1);
    expect(driver.begins).toEqual([
      { x: 900, y: 800 },
      { x: 100, y: 100 },
    ]);
    fireEvent.pointerMove(frame, { ...palm, clientX: 950 });
    fireEvent.pointerUp(frame, palm);
    expect(driver.moves).toEqual([]);
    expect(driver.ends).toBe(0);
    fireEvent.pointerUp(frame, stylus);
    expect(driver.ends).toBe(1);
  });

  it('ignores a palm while the pen is near, and hears a finger again after it has gone', () => {
    const timers = handTimers();
    const { frame, paint, driver } = setup(timers);
    onScreen(paint);
    fireEvent.pointerMove(frame, { ...stylus, button: -1 });
    fireEvent.pointerDown(frame, palm);
    fireEvent.pointerUp(frame, palm);
    expect(driver.begins).toEqual([]);
    act(() => timers.run());
    fireEvent.pointerDown(frame, palm);
    expect(driver.begins).toEqual([{ x: 900, y: 800 }]);
  });

  it('passes how hard the pen presses, and nothing for a mouse or a finger', () => {
    const { frame, paint, driver } = setup();
    onScreen(paint);
    fireEvent.pointerDown(frame, { ...stylus, pressure: 0.25 });
    fireEvent.pointerMove(frame, { ...stylus, clientX: 300, pressure: 0.75 });
    // A lifting pen reports no pressure. The last real one stands, so the line keeps its width.
    fireEvent.pointerUp(frame, { ...stylus, clientX: 320, pressure: 0 });
    expect(driver.begins).toEqual([{ x: 100, y: 100, pressure: 0.25 }]);
    expect(driver.moves.flat()).toEqual([
      { x: 300, y: 100, pressure: 0.75 },
      { x: 320, y: 100, pressure: 0.75 },
    ]);
    fireEvent.pointerDown(frame, { ...palm, pointerId: 3, pointerType: 'mouse', pressure: 0.5 });
    expect(driver.begins.at(-1)).toEqual({ x: 900, y: 800 });
  });
});

describe('a new pick while the pen is stuck down', () => {
  it('ends the old stroke with the old tool, so the next stroke has the new one', () => {
    const { frame, paint, driver, redraw, onPenChange } = setup();
    onScreen(paint);
    const click = { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 100, clientY: 100 };
    fireEvent.pointerDown(frame, click);
    fireEvent.pointerUp(frame, click);
    expect(driver.ends).toBe(0);
    const next = createDriver();
    redraw(next);
    expect(driver.ends).toBe(1);
    expect(next.ends).toBe(0);
    expect(onPenChange).toHaveBeenLastCalledWith(false);
    fireEvent.pointerDown(frame, click);
    expect(next.begins).toHaveLength(1);
  });
});

const finger = (pointerId: number, clientX: number, clientY: number) => ({
  pointerId,
  pointerType: 'touch',
  button: 0,
  clientX,
  clientY,
});

describe('zooming the picture', () => {
  it('takes back the dot the first finger left when a second joins it to pinch', () => {
    const { frame, driver } = setup(noopScheduler, true);
    fireEvent.pointerDown(frame, finger(1, 300, 250));
    fireEvent.pointerDown(frame, finger(2, 500, 250));
    expect(driver.cancels).toBe(1);
    fireEvent.pointerMove(frame, finger(1, 200, 250));
    fireEvent.pointerMove(frame, finger(2, 600, 250));
    expect(frame.style.transform).toBe('translate(-400px, -250px) scale(2)');
    fireEvent.pointerUp(frame, finger(1, 200, 250));
    // The finger still down neither paints nor zooms on its own.
    fireEvent.pointerMove(frame, finger(2, 700, 300));
    fireEvent.pointerUp(frame, finger(2, 700, 300));
    expect(driver.begins).toHaveLength(1);
    expect(driver.moves).toEqual([]);
    expect(driver.ends).toBe(0);
    expect(frame.style.transform).toBe('translate(-400px, -250px) scale(2)');
    // Once both are up, one finger paints again.
    fireEvent.pointerDown(frame, finger(3, 100, 100));
    expect(driver.begins).toHaveLength(2);
  });

  it('leaves a stroke well under way alone when another finger touches', () => {
    const timers = handTimers();
    const { frame, driver } = setup(timers, true);
    fireEvent.pointerDown(frame, finger(1, 100, 100));
    act(() => timers.run());
    fireEvent.pointerMove(frame, finger(1, 300, 100));
    fireEvent.pointerDown(frame, finger(2, 500, 250));
    expect(driver.cancels).toBe(0);
    fireEvent.pointerMove(frame, finger(1, 350, 100));
    expect(driver.moves).toHaveLength(2);
    expect(frame.style.transform).toBe('');
  });

  it('does not pinch where zoom is not offered', () => {
    const { frame, driver } = setup();
    fireEvent.pointerDown(frame, finger(1, 300, 250));
    fireEvent.pointerDown(frame, finger(2, 500, 250));
    fireEvent.pointerMove(frame, finger(2, 700, 250));
    expect(driver.cancels).toBe(0);
    expect(frame.style.transform).toBe('');
  });

  it('steps closer and back with the buttons', () => {
    const { frame, handleRef, onZoomChange } = setup(noopScheduler, true);
    act(() => handleRef.current?.zoom(1));
    expect(frame.style.transform).toBe('translate(-200px, -125px) scale(1.5)');
    expect(onZoomChange).toHaveBeenLastCalledWith(1.5);
    act(() => handleRef.current?.zoom(-1));
    expect(frame.style.transform).toBe('');
    expect(onZoomChange).toHaveBeenLastCalledWith(1);
  });

  it('moves the view instead of painting while moving around', () => {
    const { frame, driver, handleRef } = setup(noopScheduler, true, true);
    act(() => handleRef.current?.zoom(1));
    act(() => handleRef.current?.zoom(1));
    expect(frame.style.transform).toBe('translate(-400px, -250px) scale(2)');
    const press = { pointerId: 1, pointerType: 'mouse', button: 0 };
    // A drag slides the picture with the pointer.
    fireEvent.pointerDown(frame, { ...press, clientX: 400, clientY: 250 });
    fireEvent.pointerMove(frame, { ...press, clientX: 450, clientY: 280 });
    fireEvent.pointerUp(frame, { ...press, clientX: 450, clientY: 280 });
    expect(frame.style.transform).toBe('translate(-350px, -220px) scale(2)');
    // A click brings that spot to the middle, so nothing needs a drag.
    fireEvent.pointerDown(frame, { ...press, clientX: 500, clientY: 250 });
    fireEvent.pointerUp(frame, { ...press, clientX: 500, clientY: 250 });
    expect(frame.style.transform).toBe('translate(-450px, -220px) scale(2)');
    expect(driver.begins).toEqual([]);
  });
});

/** The app goes to the background. */
function hide(): void {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  fireEvent(document, new Event('visibilitychange'));
}

const interruptions = [
  ['the window loses focus', () => fireEvent.blur(window)],
  ['the app is hidden', hide],
] as const;

/** Twice as close, moving around. */
function movingAround() {
  const canvas = setup(noopScheduler, true, true);
  act(() => canvas.handleRef.current?.zoom(1));
  act(() => canvas.handleRef.current?.zoom(1));
  expect(canvas.frame.style.transform).toBe('translate(-400px, -250px) scale(2)');
  return canvas;
}

describe('fingers whose end never arrives', () => {
  it.each(interruptions)('paints again after %s during a pinch', (_name, interrupt) => {
    const { frame, driver } = setup(noopScheduler, true);
    fireEvent.pointerDown(frame, finger(1, 300, 250));
    fireEvent.pointerDown(frame, finger(2, 500, 250));
    act(() => void interrupt());
    fireEvent.pointerDown(frame, finger(3, 100, 100));
    fireEvent.pointerMove(frame, finger(3, 200, 100));
    expect(driver.begins).toHaveLength(2);
    expect(driver.moves).toHaveLength(1);
  });

  it.each(interruptions)('hears the pointer again after %s during a pan', (_name, interrupt) => {
    const { frame, cursor } = movingAround();
    fireEvent.pointerDown(frame, finger(1, 400, 250));
    act(() => void interrupt());
    fireEvent.pointerMove(frame, { pointerId: 9, pointerType: 'mouse', clientX: 10, clientY: 10 });
    expect(cursor.hidden).toBe(false);
    fireEvent.pointerDown(frame, finger(2, 400, 250));
    fireEvent.pointerMove(frame, finger(2, 450, 280));
    expect(frame.style.transform).toBe('translate(-350px, -220px) scale(2)');
  });

  it('forgets a pan the system cancels outside the picture', () => {
    const { frame, cursor } = movingAround();
    fireEvent.pointerDown(frame, finger(1, 400, 250));
    fireEvent.pointerCancel(window, finger(1, 400, 250));
    fireEvent.pointerMove(frame, { pointerId: 9, pointerType: 'mouse', clientX: 10, clientY: 10 });
    expect(cursor.hidden).toBe(false);
    fireEvent.pointerDown(frame, finger(2, 400, 250));
    fireEvent.pointerMove(frame, finger(2, 450, 280));
    expect(frame.style.transform).toBe('translate(-350px, -220px) scale(2)');
  });

  it('takes a first finger as proof that no other is still down', () => {
    const { frame, driver } = setup(noopScheduler, true);
    fireEvent.pointerDown(frame, finger(1, 300, 250));
    fireEvent.pointerDown(frame, finger(2, 500, 250));
    fireEvent.pointerDown(frame, { ...finger(3, 100, 100), isPrimary: true });
    expect(driver.begins).toHaveLength(2);
  });
});

describe('two fingers while moving around', () => {
  it('pinches, though the first finger was already moving the view', () => {
    const { frame, driver } = movingAround();
    fireEvent.pointerDown(frame, finger(1, 300, 250));
    fireEvent.pointerMove(frame, finger(1, 320, 250));
    fireEvent.pointerDown(frame, finger(2, 520, 250));
    fireEvent.pointerMove(frame, finger(1, 370, 250));
    fireEvent.pointerMove(frame, finger(2, 470, 250));
    // Half as far apart is half as close: all of the paper again.
    expect(frame.style.transform).toBe('');
    fireEvent.pointerUp(frame, finger(1, 370, 250));
    fireEvent.pointerUp(frame, finger(2, 470, 250));
    expect(driver.begins).toEqual([]);
  });

  it('leaves the pan with the pointer that started it when another joins without pinching', () => {
    const { frame } = movingAround();
    const mouse = { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 400, clientY: 250 };
    fireEvent.pointerDown(frame, mouse);
    fireEvent.pointerDown(frame, finger(2, 100, 100));
    fireEvent.pointerMove(frame, { ...mouse, clientX: 450, clientY: 280 });
    expect(frame.style.transform).toBe('translate(-350px, -220px) scale(2)');
  });
});

describe('pen lift when becoming busy on press (PR-F2)', () => {
  it('clears penDown when pointerup arrives while busy after a whole-picture effect press', () => {
    const studio = new StudioDocument(800, 500);
    const scope = createScope(noopScheduler);
    const penStates: boolean[] = [];
    const handleRef: { current: StudioCanvasHandle | null } = { current: null };
    const driver: ToolDriver = {
      behavior: 'once',
      ringSize: 0,
      begin: () => {
        rerender(
          <StudioCanvas
            studio={studio}
            driver={driver}
            scope={scope}
            busy={true}
            onPenChange={(down) => penStates.push(down)}
            handleRef={handleRef}
          />,
        );
      },
      move: () => undefined,
      end: () => undefined,
      cancel: () => undefined,
    };
    const { rerender } = render(
      <StudioCanvas
        studio={studio}
        driver={driver}
        scope={scope}
        busy={false}
        onPenChange={(down) => penStates.push(down)}
        handleRef={handleRef}
      />,
    );
    const frame = screen.getByRole('application');
    const canvas = frame.querySelector('canvas');
    if (canvas === null) throw new Error('Expected paint canvas.');
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 500));

    fireEvent.pointerDown(frame, { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 100, clientY: 100 });
    expect(frame.dataset.busy).toBe('true');
    expect(frame.dataset.pen).toBe('down');

    fireEvent.pointerUp(frame, { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 100, clientY: 100 });
    expect(frame.dataset.pen).toBe('up');
    expect(penStates.at(-1)).toBe(false);
  });
});
