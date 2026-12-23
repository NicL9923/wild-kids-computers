// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeBridge, type FakeBridge } from '../app/session/testing/fakeBridge.ts';
import { createSessionStore } from '../app/session/sessionStore.ts';
import { createManualScheduler } from '../core/activityKit/scheduler.ts';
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

/** The native app: its "Remove parent PIN" switch stays as set until the page turns it off. */
function ipad(pinReset: boolean, onMessage: (message: unknown) => void = () => {}) {
  const settings = { removeParentPin: pinReset };
  const postMessage = vi.fn<(message: unknown) => Promise<{ reset: boolean }>>(async (message) => {
    onMessage(message);
    if (typeOf(message) === 'finishPinReset') settings.removeParentPin = false;
    return { reset: settings.removeParentPin };
  });
  vi.stubGlobal('webkit', { messageHandlers: { wkHost: { postMessage } } });
  vi.stubGlobal('screen', { width: 820, height: 1180 });
  return { postMessage, settings };
}

function session() {
  return {
    start: vi.fn<() => Promise<void>>(async () => undefined),
    updateApp: vi.fn<(patch: unknown) => void>(),
    flush: vi.fn<() => Promise<void>>(async () => undefined),
    subscribe: () => () => undefined,
    getSnapshot: () => ({ status: 'ready' as const, app: { parentPin: null } }),
  };
}

const work = () => ({ finish: vi.fn<() => Promise<boolean>>(async () => true) });

const documents = () => createFakeBridge().bridge.documents;

const newPin = () => hashParentPin('1357', 100_000);

/** Real time for whatever is under way to finish, for checks that something did not happen. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
const full = () => new BridgeError('storage-full', 'No room.');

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
  const { postMessage, settings } = ipad(true, (message) => {
    if (typeOf(message) === 'finishPinReset') pinGoneWhenSwitchedOff.push(savedPin() === null);
  });
  // A failed write is tried again only when a test moves this.
  const timers = createManualScheduler({ wall: 0 });
  const store = createSessionStore({ bridge: fake.bridge, timers });
  void store.start();
  stop = startPlatform(window, createDeviceTraitsStore(window), store, work(), fake.bridge.documents);
  const asked = () => postMessage.mock.calls.filter(([message]) => typeOf(message) === 'pinResetAsked');
  const writeFailed = () => vi.waitFor(() => expect(store.getSnapshot().saveProblem).not.toBeNull());
  return { fake, store, timers, settings, savedPin, pinGoneWhenSwitchedOff, postMessage, asked, writeFailed };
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

  it.each([
    { finished: true, saves: 2, name: 'once more after the first save, for what was added in between' },
    { finished: false, saves: 1, name: 'not straight after a save that failed' },
  ])('saves $name, when hidden again before it ends', async ({ finished, saves }) => {
    const visibility: { value: DocumentVisibilityState } = { value: 'visible' };
    view(visibility);
    const store = session();
    const ends: Array<(finished: boolean) => void> = [];
    const held = { finish: vi.fn<() => Promise<boolean>>(() => new Promise((resolve) => ends.push(resolve))) };
    stop = startPlatform(window, createDeviceTraitsStore(window), store, held, documents());
    for (const value of ['hidden', 'visible', 'hidden', 'visible', 'hidden'] as const) {
      visibility.value = value;
      document.dispatchEvent(new Event('visibilitychange'));
    }
    await settle();
    expect(held.finish).toHaveBeenCalledOnce();
    ends[0]?.(finished);
    await settle();
    expect(held.finish).toHaveBeenCalledTimes(saves);
    ends[1]?.(true);
    await settle();
    expect(held.finish).toHaveBeenCalledTimes(saves);
    expect(store.flush).toHaveBeenCalledTimes(saves);
  });

  it('does not save a second time under a child who is already back', async () => {
    const visibility: { value: DocumentVisibilityState } = { value: 'visible' };
    view(visibility);
    const ends: Array<(finished: boolean) => void> = [];
    const held = { finish: vi.fn<() => Promise<boolean>>(() => new Promise((resolve) => ends.push(resolve))) };
    stop = startPlatform(window, createDeviceTraitsStore(window), session(), held, documents());
    for (const value of ['hidden', 'visible', 'hidden', 'visible'] as const) {
      visibility.value = value;
      document.dispatchEvent(new Event('visibilitychange'));
    }
    ends[0]?.(true);
    await settle();
    expect(held.finish).toHaveBeenCalledOnce();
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

  it('turns the switch off as soon as a second try has saved the PIN away', async () => {
    const { savedPin, pinGoneWhenSwitchedOff, settings, timers, writeFailed } = await ipadWithPin((fake) =>
      fake.failNext('write', 'app', full()),
    );
    await writeFailed();
    await settle();
    expect(savedPin()).not.toBeNull();
    expect(settings.removeParentPin).toBe(true);
    timers.advance(1_000);
    await vi.waitFor(() => expect(pinGoneWhenSwitchedOff).toEqual([true]));
    expect(savedPin()).toBeNull();
  });

  it('never takes a PIN a parent sets while the old one is still waiting to be saved away', async () => {
    const visibility: { value: DocumentVisibilityState } = { value: 'visible' };
    view(visibility);
    const { store, savedPin, settings, timers, writeFailed } = await ipadWithPin((fake) => {
      fake.failNext('write', 'app', full());
      fake.failNext('write', 'app', full());
    });
    await writeFailed();
    const parentPin = await newPin();
    store.updateApp({ parentPin });
    // Off at once: nothing about the old request is left to carry out.
    await vi.waitFor(() => expect(settings.removeParentPin).toBe(false));
    await settle();
    timers.advance(60_000);
    await store.flush();
    document.dispatchEvent(new Event('visibilitychange'));
    await settle();
    await store.flush();
    expect(savedPin()).toEqual(parentPin);
  });

  it('only turns the switch off when that failed once, without taking a PIN set since', async () => {
    const visibility: { value: DocumentVisibilityState } = { value: 'visible' };
    view(visibility);
    const { store, savedPin, settings, postMessage } = await ipadWithPin();
    let refused = false;
    const answer = postMessage.getMockImplementation();
    postMessage.mockImplementation(async (message) => {
      if (typeOf(message) === 'finishPinReset' && !refused) {
        refused = true;
        throw new Error('io: busy');
      }
      return answer?.(message) ?? { reset: false };
    });
    await vi.waitFor(() => expect(refused).toBe(true));
    const parentPin = await newPin();
    store.updateApp({ parentPin });
    await store.flush();
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.waitFor(() => expect(settings.removeParentPin).toBe(false));
    await settle();
    await store.flush();
    expect(savedPin()).toEqual(parentPin);
  });

  it('asks only once the app document is open, so a request taken back is not carried out', async () => {
    const { store, savedPin, settings, asked } = await ipadWithPin((fake) =>
      fake.failNext('read', 'app', new BridgeError('io', 'Busy.')),
    );
    await vi.waitFor(() => expect(store.getSnapshot().status).toBe('unavailable'));
    await settle();
    expect(asked()).toHaveLength(0);
    // The adult turns the switch off again before trying once more.
    settings.removeParentPin = false;
    await store.retryStart();
    await vi.waitFor(() => expect(asked()).toHaveLength(1));
    await settle();
    await store.flush();
    expect(savedPin()).not.toBeNull();
  });

  it('carries the request out once the app document can be read', async () => {
    const { savedPin, pinGoneWhenSwitchedOff, store } = await ipadWithPin((fake) =>
      fake.failNext('read', 'app', new BridgeError('io', 'Busy.')),
    );
    await vi.waitFor(() => expect(store.getSnapshot().status).toBe('unavailable'));
    expect(savedPin()).not.toBeNull();
    await store.retryStart();
    await vi.waitFor(() => expect(pinGoneWhenSwitchedOff).toEqual([true]));
  });

  it('keeps the PIN when nobody asked, and asks again on coming back to the app', async () => {
    const { postMessage } = ipad(false);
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
