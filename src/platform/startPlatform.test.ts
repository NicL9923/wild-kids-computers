// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeBridge, type FakeBridge } from '../app/session/testing/fakeBridge.ts';
import { createSessionStore } from '../app/session/sessionStore.ts';
import { BridgeError } from '../core/platform/bridge.ts';
import { hashParentPin } from '../core/storage/parentPin.ts';
import { appDocument } from '../core/storage/schemas.ts';
import { createDeviceTraitsStore } from './deviceTraits.ts';
import { startPlatform } from './startPlatform.ts';

const root = document.documentElement;

function view(visibility: { value: DocumentVisibilityState }) {
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility.value);
}

const typeOf = (message: unknown): unknown =>
  typeof message === 'object' && message !== null ? Reflect.get(message, 'type') : undefined;

function ipad(pinReset: boolean, onMessage: (message: unknown) => void = () => {}) {
  const postMessage = vi.fn<(message: unknown) => Promise<{ reset: boolean }>>(async (message) => {
    onMessage(message);
    return { reset: pinReset };
  });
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

const documents = () => createFakeBridge().bridge.documents;

/** Starts a session over a bridge that holds a parent PIN, then the platform, as main.tsx does. */
async function ipadWithPin(prepare: (fake: FakeBridge) => void = () => {}) {
  // The fewest iterations a saved record may have, so the document loads as a real one does.
  const parentPin = await hashParentPin('2468', 100_000);
  const fake = createFakeBridge({
    documents: { app: JSON.stringify({ ...appDocument.defaults(), parentPin }) },
  });
  prepare(fake);
  const savedPin = () => appDocument.schema.parse(JSON.parse(fake.documents.get('app') ?? '{}')).parentPin;
  /** Whether the PIN was gone from disk each time the app was told to turn the switch off. */
  const pinGoneWhenSwitchedOff: boolean[] = [];
  const postMessage = ipad(true, (message) => {
    if (typeOf(message) === 'finishPinReset') pinGoneWhenSwitchedOff.push(savedPin() === null);
  });
  const store = createSessionStore({ bridge: fake.bridge });
  void store.start();
  stop = startPlatform(window, createDeviceTraitsStore(window), store, work(), fake.bridge.documents);
  const asked = () => postMessage.mock.calls.filter(([message]) => typeOf(message) === 'pinResetAsked');
  /** Waits until the app has read its document back to see whether the PIN is gone. */
  const checked = async (reads: number) => {
    await vi.waitFor(() => expect(fake.calls.filter((call) => call === 'documents.read app')).toHaveLength(reads));
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  return { fake, store, savedPin, pinGoneWhenSwitchedOff, asked, checked };
}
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
    stop = startPlatform(window, createDeviceTraitsStore(window), session(), work(), documents());
    expect(root.dataset.host).toBe('ios');
    expect(root.dataset.device).toBe('tablet');
    expect(audioSession.type).toBe('playback');
  });

  it('saves unfinished work and queued writes once for each trip to the background', async () => {
    const visibility: { value: DocumentVisibilityState } = { value: 'visible' };
    view(visibility);
    const store = session();
    const held = work();
    stop = startPlatform(window, createDeviceTraitsStore(window), store, held, documents());
    const hide = () => {
      visibility.value = 'hidden';
      document.dispatchEvent(new Event('visibilitychange'));
    };
    document.dispatchEvent(new Event('visibilitychange'));
    expect(held.finish).not.toHaveBeenCalled();
    hide();
    window.dispatchEvent(new Event('pagehide'));
    hide();
    await vi.waitFor(() => expect(store.flush).toHaveBeenCalledOnce());
    // Still away, however late the second word comes.
    window.dispatchEvent(new Event('pagehide'));
    expect(held.finish).toHaveBeenCalledOnce();

    visibility.value = 'visible';
    document.dispatchEvent(new Event('visibilitychange'));
    hide();
    await vi.waitFor(() => expect(store.flush).toHaveBeenCalledTimes(2));
    expect(held.finish).toHaveBeenCalledTimes(2);
  });

  it('saves when a page is unloaded in view, and again after it is restored', async () => {
    const store = session();
    const held = work();
    stop = startPlatform(window, createDeviceTraitsStore(window), store, held, documents());
    window.dispatchEvent(new Event('pagehide'));
    window.dispatchEvent(new Event('pageshow'));
    window.dispatchEvent(new Event('pagehide'));
    await vi.waitFor(() => expect(store.flush).toHaveBeenCalledTimes(2));
  });

  it('saves a hidden desktop window too', async () => {
    const visibility: { value: DocumentVisibilityState } = { value: 'hidden' };
    view(visibility);
    vi.stubGlobal('wkBridge', {});
    const store = session();
    const held = work();
    const traits = createDeviceTraitsStore(window);
    stop = startPlatform(window, traits, store, held, documents());
    expect(traits.get().host).toBe('electron');
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.waitFor(() => expect(store.flush).toHaveBeenCalledOnce());
    expect(held.finish).toHaveBeenCalledOnce();
  });

  it('removes the parent PIN when an adult asked for that, then turns the switch off', async () => {
    const { savedPin, pinGoneWhenSwitchedOff, store } = await ipadWithPin();
    expect(savedPin()).not.toBeNull();
    await vi.waitFor(() => expect(pinGoneWhenSwitchedOff).toEqual([true]));
    expect(savedPin()).toBeNull();
    expect(store.getSnapshot().loadProblems).toEqual([]);
  });

  it('leaves the switch on when the PIN could not be saved away, and finishes on a later look', async () => {
    const visibility: { value: DocumentVisibilityState } = { value: 'visible' };
    view(visibility);
    const { savedPin, pinGoneWhenSwitchedOff, checked } = await ipadWithPin((fake) =>
      fake.failNext('write', 'app', new BridgeError('storage-full', 'No room.')),
    );
    await checked(2);
    expect(savedPin()).not.toBeNull();
    expect(pinGoneWhenSwitchedOff).toEqual([]);

    document.dispatchEvent(new Event('visibilitychange'));
    await vi.waitFor(() => expect(pinGoneWhenSwitchedOff).toEqual([true]));
  });

  it('leaves the switch on while the app document cannot be read', async () => {
    const { savedPin, pinGoneWhenSwitchedOff, asked, store } = await ipadWithPin((fake) =>
      fake.failNext('read', 'app', new BridgeError('io', 'Busy.')),
    );
    await vi.waitFor(() => expect(store.getSnapshot().status).toBe('unavailable'));
    expect(asked()).toHaveLength(1);
    expect(savedPin()).not.toBeNull();
    expect(pinGoneWhenSwitchedOff).toEqual([]);

    await store.retryStart();
    await vi.waitFor(() => expect(pinGoneWhenSwitchedOff).toEqual([true]));
  });

  it('keeps the PIN when nobody asked, and asks again on coming back to the app', async () => {
    const postMessage = ipad(false);
    const visibility: { value: DocumentVisibilityState } = { value: 'visible' };
    view(visibility);
    const store = session();
    stop = startPlatform(window, createDeviceTraitsStore(window), store, work(), documents());
    await vi.waitFor(() => expect(postMessage).toHaveBeenCalledTimes(1));
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.waitFor(() => expect(postMessage).toHaveBeenCalledTimes(2));
    expect(store.updateApp).not.toHaveBeenCalled();
  });

  it('asks a browser for nothing', () => {
    const store = session();
    stop = startPlatform(window, createDeviceTraitsStore(window), store, work(), documents());
    expect(root.dataset.host).toBe('browser');
    expect(store.updateApp).not.toHaveBeenCalled();
  });
});
