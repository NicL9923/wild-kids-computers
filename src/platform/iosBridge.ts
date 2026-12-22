import { BridgeError, type ExportResult, type PlatformBridge, type WindowState } from '../core/platform/bridge.ts';
import { requireBoolean, requireExportFileStem, requireInputPng } from '../core/platform/validation.ts';
import { createBrowserBridge, type BrowserBridgeOptions } from './browserBridge.ts';
import { deviceTraits } from './deviceTraits.ts';
import type { HostFile, IosHost } from './iosHost.ts';

/** The file name extension of a saved backup. */
const BACKUP_EXTENSION = 'wkbackup';

/**
 * The parts of the bridge that only a native host can give an iPhone or iPad page: many pictures
 * in one share sheet, and a backup file.
 */
export interface IosBridge extends PlatformBridge {
  output: PlatformBridge['output'] & {
    exportPictures(pictures: readonly { png: Uint8Array; fileStem: string }[]): Promise<ExportResult>;
  };
  backup: {
    save(bytes: Uint8Array, fileStem: string): Promise<ExportResult>;
    open(): Promise<Uint8Array | null>;
  };
}

/** Names that differ even on a file system that ignores case, as iCloud Drive can. */
function pictureFiles(pictures: readonly { png: Uint8Array; fileStem: string }[]): HostFile[] {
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
export function createIosBridge(options: BrowserBridgeOptions & { host: IosHost }): IosBridge {
  const { host, window: page } = options;
  const storage = createBrowserBridge(options);

  // The app fills its window and cannot close itself. Guided Access holds a child in it.
  const still: WindowState = { fullscreen: false, kioskLock: false };

  return {
    ...storage,
    info: async () => ({ ...(await storage.info()), ...deviceTraits(page, 'ios') }),
    window: {
      ...storage.window,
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
    output: {
      async exportPicture(png, fileStem) {
        return host.savePictures(pictureFiles([{ png, fileStem }]));
      },
      async exportPictures(pictures) {
        if (pictures.length === 0) throw new BridgeError('invalid-argument', 'There is no picture to save.');
        return host.savePictures(pictureFiles(pictures));
      },
      async printPicture(png) {
        return host.printPicture(requireInputPng(png, 'picture'));
      },
    },
    backup: {
      async save(bytes, fileStem) {
        return host.saveBackup(`${requireExportFileStem(fileStem)}.${BACKUP_EXTENSION}`, bytes);
      },
      open: () => host.openBackup(),
    },
  };
}
