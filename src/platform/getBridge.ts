import type { PlatformBridge } from '../core/platform/bridge.ts';
import type { WkBridgeIpc } from '../core/platform/ipc.ts';
import { version } from '../../package.json';
import { createBrowserBridge } from './browserBridge.ts';
import { createElectronBridge } from './electronBridge.ts';
import { createIosBridge } from './iosBridge.ts';
import { findIosHost } from './iosHost.ts';

declare global {
  interface Window {
    /** Set by the Electron preload. Absent in the browser build. */
    wkBridge?: WkBridgeIpc;
  }
}

let bridge: PlatformBridge | undefined;

function createBridge(): PlatformBridge {
  if (window.wkBridge !== undefined) return createElectronBridge(window.wkBridge);
  const options = { indexedDB: window.indexedDB, window, appVersion: version };
  const host = findIosHost(window);
  return host === null ? createBrowserBridge(options) : createIosBridge({ ...options, host });
}

/**
 * The Electron bridge when the preload exposed one, the iOS bridge inside the iPhone and iPad
 * app, and the browser bridge otherwise.
 */
export function getBridge(): PlatformBridge {
  bridge ??= createBridge();
  return bridge;
}
