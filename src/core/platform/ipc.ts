import type { BridgeErrorCode, PlatformBridge } from './bridge.ts';

/**
 * The wire protocol between the preload and the main process. The preload exposes one function
 * per method on `window.wkBridge` and forwards each call unchanged. The main process answers
 * with an IpcResult, because Electron flattens a thrown error into a message string and the
 * renderer needs the error code.
 */
export const BRIDGE_METHODS = [
  'info',
  'documents.read',
  'documents.write',
  'documents.readBackup',
  'documents.setAside',
  'documents.activities',
  'documents.removeProfile',
  'pictures.save',
  'pictures.list',
  'pictures.profiles',
  'pictures.read',
  'pictures.copy',
  'pictures.trash',
  'pictures.restore',
  'pictures.purge',
  'works.save',
  'works.list',
  'works.profiles',
  'works.readData',
  'works.readThumbnail',
  'works.listAssets',
  'works.readAsset',
  'works.copy',
  'works.trash',
  'works.restore',
  'works.purge',
  'window.getState',
  'window.setFullscreen',
  'window.setKioskLock',
  'window.acknowledgeCloseRequest',
  'window.quit',
  'output.exportPicture',
  'output.exportPictures',
  'output.printPicture',
  'backup.save',
  'backup.open',
  'support.details',
  'support.copyDetails',
] as const;

export type BridgeMethod = (typeof BRIDGE_METHODS)[number];

type Leaf<Path extends string> = Path extends `${infer Group}.${infer Method}`
  ? Group extends keyof PlatformBridge
    ? Method extends keyof PlatformBridge[Group]
      ? PlatformBridge[Group][Method]
      : never
    : never
  : Path extends keyof PlatformBridge
    ? PlatformBridge[Path]
    : never;

type AsyncFunction = (...args: never[]) => Promise<unknown>;

type MethodSignature<M extends BridgeMethod> = Leaf<M> extends AsyncFunction ? Leaf<M> : never;

export type IpcResult<T> = { ok: true; value: T } | { ok: false; code: BridgeErrorCode; message: string };

/** What the preload exposes as `window.wkBridge`. */
export type WkBridgeIpc = {
  [M in BridgeMethod]: (
    ...args: Parameters<MethodSignature<M>>
  ) => Promise<IpcResult<Awaited<ReturnType<MethodSignature<M>>>>>;
} & {
  onCloseRequest(listener: (request: unknown) => void): () => void;
  onMenuCommand(listener: (command: unknown) => void): () => void;
};

export function channelFor(method: BridgeMethod): `wkc:${BridgeMethod}` {
  return `wkc:${method}`;
}

/** Main to renderer: someone tried to close the window. Carries a CloseRequest. */
export const CLOSE_REQUEST_CHANNEL = 'wkc:close-request';

/** Main to renderer: Undo or Redo was chosen from the macOS Edit menu. */
export const MENU_COMMAND_CHANNEL = 'wkc:menu-command';
