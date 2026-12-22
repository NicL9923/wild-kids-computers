import { vi } from 'vitest';
import { quitWork } from '../../app/kiosk/quitWork.ts';
import type { SessionStore } from '../../app/session/sessionStore.ts';
import type { PlatformBridge } from '../../core/platform/bridge.ts';
import { createDeviceTraitsStore } from '../deviceTraits.ts';
import { startPlatform } from '../startPlatform.ts';

/**
 * Starts the platform as main.tsx does, and sends the app to the background and back. Call `stop`
 * after the test. `vi.restoreAllMocks` puts the page's visibility back.
 */
export function platformFor(store: SessionStore, documents: PlatformBridge['documents']) {
  let visibility: DocumentVisibilityState = 'visible';
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
  const stop = startPlatform(window, createDeviceTraitsStore(window), store, quitWork, documents);
  const change = (next: DocumentVisibilityState) => {
    visibility = next;
    document.dispatchEvent(new Event('visibilitychange'));
  };
  return {
    hide: () => change('hidden'),
    show: () => change('visible'),
    pageHide: () => window.dispatchEvent(new Event('pagehide')),
    stop,
  };
}
