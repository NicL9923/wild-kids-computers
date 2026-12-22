// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { generateLevel, TINY } from './level.ts';
import ZoomExplorerActivity from './ZoomExplorerActivity.tsx';

afterEach(cleanup);

function show() {
  const level = generateLevel(42, 1, 'band-6-8');
  const fake = createFakeKit();
  const view = render(<ZoomExplorerActivity level={level} band='band-6-8' kit={fake.kit} />);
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

  it('uses only singular target items (no cherries)', () => {
    expect(TINY as readonly string[]).not.toContain('cherries');
  });
});
