// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDeviceTraitsStore } from './deviceTraits.ts';
import { startPlatform } from './startPlatform.ts';

const root = document.documentElement;

function view(visibility: { value: DocumentVisibilityState }) {
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility.value);
}

function ipad(pinReset: boolean) {
  const postMessage = vi.fn<(message: unknown) => Promise<{ reset: boolean }>>(async () => ({ reset: pinReset }));
  vi.stubGlobal('webkit', { messageHandlers: { wkHost: { postMessage } } });
  vi.stubGlobal('screen', { width: 820, height: 1180 });
  return postMessage;
}

function session() {
  return {
    start: vi.fn<() => Promise<void>>(async () => undefined),
    updateApp: vi.fn<(patch: unknown) => void>(),
    flush: vi.fn<() => Promise<void>>(async () => undefined),
  };
}

const work = () => ({ finish: vi.fn<() => Promise<boolean>>(async () => true) });
let stop: (() => void) | undefined;

afterEach(() => {
  stop?.();
  stop = undefined;
  root.removeAttribute('data-host');
  root.removeAttribute('data-device');
  document.head.replaceChildren();
});

describe('startPlatform', () => {
  it('marks the page with its host and device, and plays through the silent switch', () => {
    ipad(false);
    const audioSession = { type: 'auto' };
    vi.stubGlobal('navigator', { audioSession });
    stop = startPlatform(window, createDeviceTraitsStore(window), session(), work());
    expect(root.dataset.host).toBe('ios');
    expect(root.dataset.device).toBe('tablet');
    expect(audioSession.type).toBe('playback');
  });

  it('saves unfinished work and queued writes when the app goes to the background', async () => {
    const visibility: { value: DocumentVisibilityState } = { value: 'visible' };
    view(visibility);
    const store = session();
    const held = work();
    stop = startPlatform(window, createDeviceTraitsStore(window), store, held);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(held.finish).not.toHaveBeenCalled();
    visibility.value = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.waitFor(() => expect(store.flush).toHaveBeenCalledOnce());
    expect(held.finish).toHaveBeenCalledOnce();
    window.dispatchEvent(new Event('pagehide'));
    await vi.waitFor(() => expect(store.flush).toHaveBeenCalledTimes(2));
  });

  it('removes the parent PIN when an adult asked for that in the Settings app', async () => {
    const postMessage = ipad(true);
    const store = session();
    stop = startPlatform(window, createDeviceTraitsStore(window), store, work());
    await vi.waitFor(() => expect(store.updateApp).toHaveBeenCalledWith({ parentPin: null }));
    expect(postMessage).toHaveBeenCalledWith({ type: 'takePinReset' });
  });

  it('keeps the PIN when nobody asked, and asks again on coming back to the app', async () => {
    const postMessage = ipad(false);
    const visibility: { value: DocumentVisibilityState } = { value: 'visible' };
    view(visibility);
    const store = session();
    stop = startPlatform(window, createDeviceTraitsStore(window), store, work());
    await vi.waitFor(() => expect(postMessage).toHaveBeenCalledTimes(1));
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.waitFor(() => expect(postMessage).toHaveBeenCalledTimes(2));
    expect(store.updateApp).not.toHaveBeenCalled();
  });

  it('asks a browser for nothing', () => {
    const store = session();
    stop = startPlatform(window, createDeviceTraitsStore(window), store, work());
    expect(root.dataset.host).toBe('browser');
    expect(store.updateApp).not.toHaveBeenCalled();
  });
});
