// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { browserAudioEnvironment } from './createAppAudio.ts';

describe('waking the sound device in the browser', () => {
  it.each([
    ['the page is shown again', () => document.dispatchEvent(new Event('visibilitychange'))],
    ['the page comes back from the back-forward cache', () => window.dispatchEvent(new Event('pageshow'))],
    ['the window gets focus', () => window.dispatchEvent(new Event('focus'))],
    ['the child touches the screen', () => document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))],
    ['the child presses a key', () => document.body.dispatchEvent(new Event('keydown', { bubbles: true }))],
  ])('wakes when %s, until it is stopped', (_name, happen) => {
    const listener = vi.fn<() => void>();
    const stop = browserAudioEnvironment.onWake?.(listener);
    happen();
    expect(listener).toHaveBeenCalledOnce();
    stop?.();
    happen();
    expect(listener).toHaveBeenCalledOnce();
  });
});
