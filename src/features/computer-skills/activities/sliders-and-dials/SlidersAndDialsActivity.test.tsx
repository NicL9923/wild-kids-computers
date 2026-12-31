// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { pressBeforeRender } from '../../../../activityShell/testing/keys.ts';
import { generateLevel, MAX_DIAL_DIFFICULTY, type Control, type DialsLevel } from './level.ts';
import SlidersAndDialsActivity from './SlidersAndDialsActivity.tsx';

afterEach(cleanup);

/** One control at least three stops from its flag, so two keys do not reach it yet. */
function farLevel(): DialsLevel {
  for (let difficulty = 1; difficulty <= MAX_DIAL_DIFFICULTY; difficulty++) {
    for (let seed = 1; seed < 500; seed++) {
      const far = generateLevel(seed, difficulty, 'band-6-8').controls.find(
        (control) => Math.abs(control.target - control.start) >= 3,
      );
      if (far !== undefined) return { controls: [far] };
    }
  }
  throw new Error('No seed gives a control three stops from its flag');
}

const LEVEL = farLevel();

/** Layout is the I/O edge here: jsdom lays nothing out, so the dial face gets a fixed box. */
function placeAt(element: Element | null, left: number, top: number, width: number, height: number): DOMRect {
  if (element === null) throw new Error('Nothing to place');
  const rect = new DOMRect(left, top, width, height);
  Object.defineProperty(element, 'getBoundingClientRect', {
    configurable: true,
    value: () => rect,
  });
  return rect;
}

/** Projects a viewBox (200x118) point into client coordinates using SVG xMidYMid meet. */
function viewBoxToClient(rect: DOMRect, x: number, y: number): { x: number; y: number } {
  const scale = Math.min(rect.width / 200, rect.height / 118);
  const offsetX = (rect.width - 200 * scale) / 2;
  const offsetY = (rect.height - 118 * scale) / 2;
  return { x: rect.left + offsetX + x * scale, y: rect.top + offsetY + y * scale };
}

/** Reads the rendered tick's outer point in client coordinates for `stop`. */
function tickClientPoint(container: HTMLElement, rect: DOMRect, stop: number): { x: number; y: number } {
  const ticks = container.querySelectorAll('.dials-dial-tick');
  const tick = ticks[stop];
  if (tick === undefined) throw new Error(`Missing tick ${String(stop)}`);
  return viewBoxToClient(rect, Number(tick.getAttribute('x2')), Number(tick.getAttribute('y2')));
}

function renderDial(stops: number, start: number, target: number, box: { w: number; h: number } = { w: 400, h: 236 }) {
  const control: Control = { id: 'dial-0', kind: 'dial', color: 'blue', stops, start, target };
  const fake = createFakeKit();
  const view = render(
    <SlidersAndDialsActivity level={{ controls: [control] }} band={asLookBand('band-6-8')} kit={fake.kit} />,
  );
  const face = view.container.querySelector('.dials-face');
  const rect = placeAt(face, 100, 50, box.w, box.h);
  const root = view.container.querySelector<HTMLElement>('[data-control="dial-0"]');
  const button = view.container.querySelector<HTMLButtonElement>('[data-control="dial-0"] button');
  if (root === null || button === null) throw new Error('Missing dial elements');
  return { view, rect, root, button };
}

describe('sliders and dials when keys come faster than the screen draws', () => {
  it('moves the knob one stop for every arrow key', () => {
    const control = LEVEL.controls[0];
    if (control === undefined) throw new Error('The level has a control');
    const fake = createFakeKit();
    const view = render(<SlidersAndDialsActivity level={LEVEL} band={asLookBand('band-6-8')} kit={fake.kit} />);
    const knob = view.container.querySelector<HTMLElement>(`[data-control="${control.id}"] button`);
    knob?.focus();
    const toward = control.target > control.start ? 'ArrowRight' : 'ArrowLeft';
    pressBeforeRender([toward, toward]);
    const step = control.target > control.start ? 2 : -2;
    expect(view.container.querySelector<HTMLElement>(`[data-control="${control.id}"]`)?.dataset.value).toBe(
      String(control.start + step),
    );
  });
});

describe('dial angular mapping', () => {
  it.each([7, 9, 11])('hits every stop of a %i-stop dial by click-to-place and by drag', (stops) => {
    const max = stops - 1;
    for (let stop = 0; stop <= max; stop += 1) {
      const start = stop >= 2 ? 0 : max;
      // Click-to-place onto the rendered tick point.
      const clickView = renderDial(stops, start, stop);
      const clickFrom = tickClientPoint(clickView.view.container, clickView.rect, start);
      const clickTo = tickClientPoint(clickView.view.container, clickView.rect, stop);
      fireEvent.pointerDown(clickView.button, {
        clientX: clickFrom.x,
        clientY: clickFrom.y,
        button: 0,
        buttons: 1,
        pointerId: 1,
      });
      fireEvent.pointerUp(window, {
        clientX: clickFrom.x,
        clientY: clickFrom.y,
        button: 0,
        buttons: 0,
        pointerId: 1,
      });
      fireEvent.pointerUp(window, { clientX: clickTo.x, clientY: clickTo.y, button: 0, buttons: 0, pointerId: 1 });
      expect(clickView.root.dataset.value, `${String(stops)}-stop click stop ${String(stop)}`).toBe(String(stop));
      clickView.view.unmount();

      // Drag directly onto the rendered tick point.
      const dragView = renderDial(stops, start, stop);
      const dragFrom = tickClientPoint(dragView.view.container, dragView.rect, start);
      const dragTo = tickClientPoint(dragView.view.container, dragView.rect, stop);
      fireEvent.pointerDown(dragView.button, {
        clientX: dragFrom.x,
        clientY: dragFrom.y,
        button: 0,
        buttons: 1,
        pointerId: 1,
      });
      fireEvent.pointerMove(window, { clientX: dragTo.x, clientY: dragTo.y, buttons: 1, pointerId: 1 });
      fireEvent.pointerUp(window, { clientX: dragTo.x, clientY: dragTo.y, button: 0, buttons: 0, pointerId: 1 });
      expect(dragView.root.dataset.value, `${String(stops)}-stop drag stop ${String(stop)}`).toBe(String(stop));
      dragView.view.unmount();
    }
  });

  it('accounts for SVG xMidYMid meet when the face rect differs from 200:118', () => {
    const stops = 11;
    const max = stops - 1;
    const stop = 1;
    const { view, rect, root, button } = renderDial(stops, max, stop, { w: 600, h: 236 });
    const from = tickClientPoint(view.container, rect, max);
    const to = tickClientPoint(view.container, rect, stop);
    fireEvent.pointerDown(button, { clientX: from.x, clientY: from.y, button: 0, buttons: 1, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: to.x, clientY: to.y, buttons: 1, pointerId: 1 });
    fireEvent.pointerUp(window, { clientX: to.x, clientY: to.y, button: 0, buttons: 0, pointerId: 1 });
    expect(root.dataset.value).toBe(String(stop));
  });

  it.each([
    ['left of hub below hub clamps to 0', 4, -60, 20, '0'],
    ['right of hub below hub clamps to max', 2, 60, 20, '6'],
  ])('%s', (_label, start, dx, dy, expected) => {
    const { rect, root, button } = renderDial(7, start, 3);
    const hub = viewBoxToClient(rect, 100, 104);
    fireEvent.pointerDown(button, { clientX: hub.x, clientY: hub.y - 40, button: 0, buttons: 1, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: hub.x + dx, clientY: hub.y + dy, buttons: 1, pointerId: 1 });
    fireEvent.pointerUp(window, { clientX: hub.x + dx, clientY: hub.y + dy, button: 0, buttons: 0, pointerId: 1 });
    expect(root.dataset.value).toBe(expected);
  });
});
