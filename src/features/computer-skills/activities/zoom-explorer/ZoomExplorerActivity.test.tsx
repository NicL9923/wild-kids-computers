// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { resetInputKind } from '../../shared/inputKind.ts';
import { pointerIsCoarse } from '../../shared/testing/inputKind.ts';
import { generateLevel, TINY } from './level.ts';
import { strings } from './strings.ts';
import ZoomExplorerActivity from './ZoomExplorerActivity.tsx';

afterEach(cleanup);

function show() {
  const level = generateLevel(42, 1, 'band-6-8');
  const fake = createFakeKit();
  const view = render(<ZoomExplorerActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);
  const stage = view.container.querySelector<HTMLElement>('.zoom-stage');
  if (stage === null) throw new Error('No zoom explorer stage');
  return { fake, stage };
}

function press(init: KeyboardEventInit) {
  act(() => {
    fireEvent.keyDown(document.activeElement ?? window, init);
  });
}

describe('zoom explorer', () => {
  // Plain +/- keys work in both Electron and browser builds; Ctrl/Cmd +/- applies to the browser
  // build because Electron's before-input-event zoom guard intercepts those chords to protect windowFit.
  it('zooms with plain +/- and browser Ctrl/Cmd +/- shortcuts while ignoring Alt', () => {
    const { stage } = show();
    expect(stage.dataset.zoomStep).toBe('0');

    press({ key: '=' });
    expect(stage.dataset.zoomStep).toBe('1');

    press({ key: '=', ctrlKey: true });
    expect(stage.dataset.zoomStep).toBe('2');

    press({ key: '+', metaKey: true });
    expect(stage.dataset.zoomStep).toBe('3');

    press({ key: '-', ctrlKey: true });
    expect(stage.dataset.zoomStep).toBe('2');

    press({ key: '_', metaKey: true });
    expect(stage.dataset.zoomStep).toBe('1');

    press({ key: '=', altKey: true });
    expect(stage.dataset.zoomStep).toBe('1');

    press({ key: '-' });
    expect(stage.dataset.zoomStep).toBe('0');
  });

  it('does not let a held Enter click a thing again and again', () => {
    const { stage } = show();
    const thing = stage.querySelector('.zoom-thing');
    if (thing === null) throw new Error('No thing');
    expect(fireEvent.keyDown(thing, { key: 'Enter', repeat: true })).toBe(false);
  });

  it('uses only singular target items (no cherries)', () => {
    expect(TINY as readonly string[]).not.toContain('cherries');
  });
});

/** Fingers this far apart, centered on the picture. */
const fingers = (apart: number) => [
  { identifier: 1, clientX: 500 - apart / 2, clientY: 300 },
  { identifier: 2, clientX: 500 + apart / 2, clientY: 300 },
];

function pinch(element: Element, from: number, to: number): boolean {
  act(() => {
    fireEvent.touchStart(element, { touches: fingers(from) });
  });
  let passed = true;
  act(() => {
    passed = fireEvent.touchMove(element, { touches: fingers(to) });
    fireEvent.touchEnd(element, { touches: [] });
  });
  return passed;
}

describe('zoom explorer with two fingers', () => {
  beforeEach(() => {
    resetInputKind();
    pointerIsCoarse();
  });

  afterEach(() => vi.unstubAllGlobals());

  it('zooms in when they spread and out when they pinch, and keeps the page still', () => {
    const { stage } = show();
    const picture = stage.querySelector('.zoom-viewport');
    if (picture === null) throw new Error('No picture');
    expect(pinch(picture, 100, 150)).toBe(false);
    expect(stage.dataset.zoomStep).toBe('1');
    pinch(picture, 100, 150);
    expect(stage.dataset.zoomStep).toBe('2');
    pinch(picture, 200, 100);
    expect(stage.dataset.zoomStep).toBe('1');
    // Fingers that hold still, or one finger scrolling, change nothing.
    pinch(picture, 100, 105);
    act(() => {
      fireEvent.touchStart(picture, { touches: fingers(100).slice(0, 1) });
      fireEvent.touchMove(picture, { touches: fingers(400).slice(0, 1) });
    });
    expect(stage.dataset.zoomStep).toBe('1');
  });

  it('says to spread two fingers', () => {
    const { fake } = show();
    const instruction = fake.calls.find((call) => call.call === 'instruction');
    expect(instruction?.ids).toContain(strings.spreadFind.id);
  });
});
