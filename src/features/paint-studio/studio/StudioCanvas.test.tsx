// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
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
} {
  const begins: ToolPoint[] = [];
  const moves: (readonly ToolPoint[])[] = [];
  return {
    behavior: 'stroke',
    ringSize: 20,
    begins,
    moves,
    ends: 0,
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

function setup() {
  const studio = new StudioDocument();
  const driver = createDriver();
  const scope = createScope(noopScheduler);
  const handleRef: { current: StudioCanvasHandle | null } = { current: null };
  const onPenChange = vi.fn<(down: boolean) => void>();
  const view = render(
    <StudioCanvas
      studio={studio}
      driver={driver}
      scope={scope}
      busy={false}
      onPenChange={onPenChange}
      handleRef={handleRef}
    />,
  );
  const frame = view.getByRole('application');
  const paint = frame.querySelector('canvas[data-layer="paint"]');
  if (!(paint instanceof HTMLCanvasElement)) throw new Error('Expected paint canvas.');
  const cursor = frame.querySelector('.wk-paint-cursor');
  if (!(cursor instanceof HTMLDivElement)) throw new Error('Expected cursor element.');
  return { frame, paint, cursor, driver, handleRef, scope, onPenChange, ...view };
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
