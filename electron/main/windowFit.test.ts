import { describe, expect, it } from 'vitest';
import { keepPageFitted, type FittableWindow } from './windowFit.ts';

function fakeWindow(size: number[]) {
  const listeners = new Map<string, () => void>();
  const zooms: number[] = [];
  const state = { size, destroyed: false };
  const window: FittableWindow = {
    on: (event, listener) => listeners.set(event, listener),
    getContentSize: () => state.size,
    isDestroyed: () => state.destroyed,
    webContents: {
      on: (event, listener) => listeners.set(event, listener),
      setZoomFactor: (factor) => zooms.push(factor),
    },
  };
  return { window, zooms, state, fire: (event: string) => listeners.get(event)?.() };
}

describe('keepPageFitted', () => {
  it('fits at once, after a resize, and after each page load, and reports each factor', () => {
    const { window, zooms, state, fire } = fakeWindow([1280, 800]);
    const reported: number[] = [];
    keepPageFitted(window, (factor) => reported.push(factor));
    state.size = [512, 800];
    fire('resize');
    fire('did-finish-load');
    expect(zooms).toEqual([1, 0.5, 0.5]);
    expect(reported).toEqual(zooms);
  });

  it('leaves a destroyed window alone', () => {
    const { window, zooms, state, fire } = fakeWindow([1280, 800]);
    keepPageFitted(window, () => undefined);
    state.destroyed = true;
    fire('resize');
    expect(zooms).toEqual([1]);
  });
});
