// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FIRST_SCREEN_MARK } from '../core/platform/firstScreen.ts';
import { reportFirstScreen } from './firstScreen.ts';

const info = vi.fn<(message: unknown) => void>();
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
  vi.spyOn(console, 'info').mockImplementation(info);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  info.mockClear();
});

/** Lets the MutationObserver deliver, then draws the given number of frames. */
async function frames(count: number): Promise<void> {
  await Promise.resolve();
  for (let index = 0; index < count; index += 1) vi.advanceTimersToNextFrame();
  await Promise.resolve();
}

const element = (tag: string) => document.createElement(tag);

describe('reportFirstScreen', () => {
  it('says nothing for a loading or try-again screen, which have no main landmark', async () => {
    const root = element('div');
    reportFirstScreen(root);
    root.append(element('div'));
    await frames(3);
    expect(info).not.toHaveBeenCalled();
  });

  it('logs the mark once, only after the screen has had a frame to paint', async () => {
    const root = element('div');
    reportFirstScreen(root);
    root.append(element('main'));
    await frames(1);
    expect(info).not.toHaveBeenCalled();
    await frames(1);
    expect(info.mock.calls).toEqual([[FIRST_SCREEN_MARK]]);
    root.replaceChildren(element('main'));
    await frames(3);
    expect(info).toHaveBeenCalledTimes(1);
  });

  it('keeps waiting when the screen goes away before it painted', async () => {
    const root = element('div');
    reportFirstScreen(root);
    root.append(element('main'));
    await frames(1);
    root.replaceChildren();
    await frames(2);
    expect(info).not.toHaveBeenCalled();
    root.append(element('main'));
    await frames(2);
    expect(info).toHaveBeenCalledTimes(1);
  });
});
