import { BridgeError, isMenuCommand, toCloseRequest, type PlatformBridge } from '../core/platform/bridge.ts';
import type { IpcResult, WkBridgeIpc } from '../core/platform/ipc.ts';

async function unwrap<T>(pending: Promise<IpcResult<T>>): Promise<T> {
  const result = await pending;
  if (result.ok) return result.value;
  throw new BridgeError(result.code, result.message);
}

/** The PlatformBridge over the IPC functions the preload exposes as window.wkBridge. */
export function createElectronBridge(ipc: WkBridgeIpc): PlatformBridge {
  return {
    info: () => unwrap(ipc.info()),
    documents: {
      read: (name, upTo) => unwrap(ipc['documents.read'](name, upTo)),
      readBackup: (name) => unwrap(ipc['documents.readBackup'](name)),
      write: (name, text) => unwrap(ipc['documents.write'](name, text)),
      setAside: (name, newerVersion) => unwrap(ipc['documents.setAside'](name, newerVersion)),
      activities: (profileId) => unwrap(ipc['documents.activities'](profileId)),
      removeProfile: (profileId) => unwrap(ipc['documents.removeProfile'](profileId)),
    },
    pictures: {
      save: (profileId, input) => unwrap(ipc['pictures.save'](profileId, input)),
      list: (profileId, place) => unwrap(ipc['pictures.list'](profileId, place)),
      profiles: () => unwrap(ipc['pictures.profiles']()),
      read: (profileId, id, file) => unwrap(ipc['pictures.read'](profileId, id, file)),
      copy: (profileId, id, destinationId) => unwrap(ipc['pictures.copy'](profileId, id, destinationId)),
      trash: (profileId, id, deletionId) => unwrap(ipc['pictures.trash'](profileId, id, deletionId)),
      restore: (profileId, id) => unwrap(ipc['pictures.restore'](profileId, id)),
      purge: (profileId, id, deletionId) => unwrap(ipc['pictures.purge'](profileId, id, deletionId)),
    },
    works: {
      save: (profileId, kind, input) => unwrap(ipc['works.save'](profileId, kind, input)),
      list: (profileId, kind, place) => unwrap(ipc['works.list'](profileId, kind, place)),
      profiles: () => unwrap(ipc['works.profiles']()),
      readData: (profileId, kind, id) => unwrap(ipc['works.readData'](profileId, kind, id)),
      readThumbnail: (profileId, kind, id) => unwrap(ipc['works.readThumbnail'](profileId, kind, id)),
      listAssets: (profileId, kind, id) => unwrap(ipc['works.listAssets'](profileId, kind, id)),
      readAsset: (profileId, kind, id, assetId) => unwrap(ipc['works.readAsset'](profileId, kind, id, assetId)),
      copy: (profileId, kind, id, destinationId) => unwrap(ipc['works.copy'](profileId, kind, id, destinationId)),
      trash: (profileId, kind, id, deletionId) => unwrap(ipc['works.trash'](profileId, kind, id, deletionId)),
      restore: (profileId, kind, id) => unwrap(ipc['works.restore'](profileId, kind, id)),
      purge: (profileId, kind, id, deletionId) => unwrap(ipc['works.purge'](profileId, kind, id, deletionId)),
    },
    window: {
      getState: () => unwrap(ipc['window.getState']()),
      setFullscreen: (on) => unwrap(ipc['window.setFullscreen'](on)),
      setKioskLock: (on) => unwrap(ipc['window.setKioskLock'](on)),
      onCloseRequest: (listener) => ipc.onCloseRequest((request) => listener(toCloseRequest(request))),
      // The main process sends only known commands; anything else is dropped, never run.
      onMenuCommand: (listener) =>
        ipc.onMenuCommand((command) => {
          if (isMenuCommand(command)) listener(command);
        }),
      acknowledgeCloseRequest: () => unwrap(ipc['window.acknowledgeCloseRequest']()),
      quit: () => unwrap(ipc['window.quit']()),
    },
    output: {
      exportPicture: (png, fileStem) => unwrap(ipc['output.exportPicture'](png, fileStem)),
      exportPictures: (pictures) => unwrap(ipc['output.exportPictures'](pictures)),
      printPicture: (png) => unwrap(ipc['output.printPicture'](png)),
    },
    support: {
      details: () => unwrap(ipc['support.details']()),
      copyDetails: () => unwrap(ipc['support.copyDetails']()),
    },
    backup: {
      save: (bytes, fileStem) => unwrap(ipc['backup.save'](bytes, fileStem)),
      open: () => unwrap(ipc['backup.open']()),
    },
  };
}
