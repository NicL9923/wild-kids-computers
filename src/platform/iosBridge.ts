import type { ExportedPicture, PlatformBridge, WindowState } from '../core/platform/bridge.ts';
import {
  requireBackupBytes,
  requireBoolean,
  requireExportedPictures,
  requireExportFileStem,
  requireInputPng,
} from '../core/platform/validation.ts';
import { createBrowserBridge, type BrowserBridgeOptions } from './browserBridge.ts';
import { deviceTraits } from './deviceTraits.ts';
import type { HostFile, IosHost } from './iosHost.ts';

/** Names that differ even on a file system that ignores case, as iCloud Drive can. */
function pictureFiles(pictures: readonly ExportedPicture[]): HostFile[] {
  const taken = new Set<string>();
  return pictures.map(({ png, fileStem }) => {
    const bytes = requireInputPng(png, 'picture');
    const stem = requireExportFileStem(fileStem);
    let name = `${stem}.png`;
    for (let count = 2; taken.has(name.toLowerCase()); count += 1) name = `${stem} ${String(count)}.png`;
    taken.add(name.toLowerCase());
    return { name, bytes };
  });
}

/**
 * The PlatformBridge of the iPhone and iPad app. Documents and pictures live in the web view's
 * own storage, under the same names as in every release since 0.2.0, so saved children carry
 * over. Only what a web page cannot do there goes to the native host.
 */
export function createIosBridge(options: BrowserBridgeOptions & { host: IosHost }): PlatformBridge {
  const { host, window: page } = options;
  const native: Pick<PlatformBridge, 'output' | 'backup'> = {
    output: {
      async exportPicture(png, fileStem) {
        return host.savePictures(pictureFiles([{ png, fileStem }]));
      },
      async exportPictures(pictures) {
        return host.savePictures(pictureFiles(requireExportedPictures(pictures)));
      },
      async printPicture(png) {
        return host.printPicture(requireInputPng(png, 'picture'));
      },
    },
    backup: {
      async save(bytes, fileStem) {
        return host.saveBackup(`${requireExportFileStem(fileStem)}.zip`, requireBackupBytes(bytes));
      },
      open: () => host.openBackup(),
    },
  };
  // Given to the shared bridge, so a failure in the share sheet reaches the support log too.
  const shared = createBrowserBridge({ ...options, native });

  // The app fills its window and cannot close itself. Guided Access holds a child in it.
  const still: WindowState = { fullscreen: false, kioskLock: false };

  return {
    ...shared,
    info: async () => ({ ...(await shared.info()), ...deviceTraits(page, 'ios') }),
    window: {
      ...shared.window,
      getState: async () => still,
      async setFullscreen(on) {
        requireBoolean(on, 'fullscreen');
        return still;
      },
      async setKioskLock(on) {
        requireBoolean(on, 'kioskLock');
        return still;
      },
      quit: async () => undefined,
    },
  };
}
