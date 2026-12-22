import { describeDevice, type AppHost, type DeviceTraits } from '../core/platform/device.ts';
import { findIosHost } from './iosHost.ts';

/** The desktop app has its preload, the iPhone and iPad app its native host, a browser neither. */
export function hostOf(page: Window): AppHost {
  if (page.wkBridge !== undefined) return 'electron';
  return findIosHost(page) === null ? 'browser' : 'ios';
}

const TOUCH_PRIMARY = '(pointer: coarse)';
const ANY_FINE = '(any-pointer: fine)';

function matches(page: Window, query: string, fallback: boolean): boolean {
  return typeof page.matchMedia === 'function' ? page.matchMedia(query).matches : fallback;
}

/** What the device is and can do right now. */
export function deviceTraits(page: Window, host: AppHost = hostOf(page), typedOnKeys = false): DeviceTraits {
  return describeDevice({
    host,
    typedOnKeys,
    touchPrimary: matches(page, TOUCH_PRIMARY, false),
    anyFinePointer: matches(page, ANY_FINE, true),
    screenShortSide: Math.min(page.screen.width, page.screen.height),
  });
}

/** A key from a real keyboard: one pressed where no software keyboard could be up. */
function isHardwareKey(event: KeyboardEvent): boolean {
  if (event.key === 'Unidentified' || event.key === '') return false;
  const { target } = event;
  if (!(target instanceof HTMLElement)) return true;
  return target.closest('input, textarea, select, [contenteditable]') === null;
}

export interface DeviceTraitsStore {
  /** The same object until something changes, so React can compare snapshots. */
  readonly get: () => DeviceTraits;
  readonly subscribe: (listener: () => void) => () => void;
}

/** Traits that follow a trackpad being attached and the first press on a hardware keyboard. */
export function createDeviceTraitsStore(page: Window): DeviceTraitsStore {
  let typed = false;
  let current: DeviceTraits | undefined;
  const listeners = new Set<() => void>();

  const read = () => deviceTraits(page, hostOf(page), typed);
  const refresh = () => {
    const next = read();
    if (
      current !== undefined &&
      Object.entries(next).every(([key, value]) => Reflect.get(current ?? {}, key) === value)
    )
      return;
    current = next;
    for (const listener of listeners) listener();
  };
  const onKey = (event: KeyboardEvent) => {
    if (typed || !isHardwareKey(event)) return;
    typed = true;
    refresh();
  };

  let stop: (() => void) | undefined;
  const start = () => {
    const queries =
      typeof page.matchMedia === 'function' ? [TOUCH_PRIMARY, ANY_FINE].map((query) => page.matchMedia(query)) : [];
    for (const query of queries) query.addEventListener('change', refresh);
    page.addEventListener('keydown', onKey, { capture: true });
    return () => {
      for (const query of queries) query.removeEventListener('change', refresh);
      page.removeEventListener('keydown', onKey, { capture: true });
    };
  };

  return {
    get: () => (current ??= read()),
    subscribe(listener) {
      if (listeners.size === 0) stop = start();
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) stop?.();
      };
    },
  };
}

let shared: DeviceTraitsStore | undefined;

/** The page's one store, so every screen agrees and a key press is remembered. */
export function deviceTraitsStore(): DeviceTraitsStore {
  shared ??= createDeviceTraitsStore(window);
  return shared;
}
