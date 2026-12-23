// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDeviceTraitsStore, deviceTraits, hostOf } from './deviceTraits.ts';

/** A media query list that the test can flip. */
function media(matches: Record<string, boolean>) {
  const listeners = new Set<() => void>();
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      get matches() {
        return matches[query] ?? false;
      },
      addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
    })),
  );
  return {
    set(query: string, value: boolean) {
      matches[query] = value;
      for (const listener of listeners) listener();
    },
    listeners,
  };
}

const ipad = () => {
  vi.stubGlobal('webkit', { messageHandlers: { wkHost: { postMessage: vi.fn<() => void>() } } });
  vi.stubGlobal('screen', { width: 820, height: 1180 });
  return media({ '(pointer: coarse)': true });
};

afterEach(() => {
  document.body.replaceChildren();
});

describe('hostOf', () => {
  it('knows the desktop app by its preload and the iOS app by its native host', () => {
    media({});
    expect(hostOf(window)).toBe('browser');
    ipad();
    expect(hostOf(window)).toBe('ios');
    vi.stubGlobal('wkBridge', {});
    expect(hostOf(window)).toBe('electron');
  });
});

describe('the device traits store', () => {
  it('turns the keyboard on when a real key is pressed, and tells subscribers once', () => {
    ipad();
    const store = createDeviceTraitsStore(window);
    const changed = vi.fn<() => void>();
    const stop = store.subscribe(changed);
    expect(store.get()).toMatchObject({ host: 'ios', device: 'tablet', hardwareKeyboard: false });
    const before = store.get();
    expect(store.get()).toBe(before);

    // A software keyboard types only into a text field, so this proves nothing.
    const field = document.createElement('input');
    document.body.append(field);
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
    expect(store.get().hardwareKeyboard).toBe(false);

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
    expect(store.get().hardwareKeyboard).toBe(true);
    expect(changed).toHaveBeenCalledTimes(1);
    stop();
  });

  it('follows a trackpad that is attached and removed, and stops listening', () => {
    const queries = ipad();
    const store = createDeviceTraitsStore(window);
    const changed = vi.fn<() => void>();
    const stop = store.subscribe(changed);
    queries.set('(any-pointer: fine)', true);
    expect(store.get().precisePointer).toBe(true);
    queries.set('(any-pointer: fine)', false);
    expect(store.get().precisePointer).toBe(false);
    expect(changed).toHaveBeenCalledTimes(2);
    stop();
    expect(queries.listeners.size).toBe(0);
  });

  it('answers without matchMedia, as a test page does', () => {
    expect(deviceTraits(window, 'browser')).toMatchObject({ device: 'desktop' });
  });
});
