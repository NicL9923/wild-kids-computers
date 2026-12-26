import { z } from 'zod';
import { BridgeError, type PlatformBridge } from '../../src/core/platform/bridge.ts';
import { BRIDGE_METHODS, type BridgeMethod, type IpcResult } from '../../src/core/platform/ipc.ts';
import {
  bytesSchema,
  documentNameSchema,
  documentVersionSchema,
  exportedPicturesSchema,
  exportFileStemSchema,
  pictureFileSchema,
  picturePlaceSchema,
  safeIdSchema,
  savePictureInputSchema,
  saveWorkInputSchema,
  workKindSchema,
  workPlaceSchema,
} from '../../src/core/platform/validation.ts';
import { errorCode } from './atomicWrite.ts';

const STORAGE_FULL_CODES = new Set(['ENOSPC', 'EDQUOT']);

/** The bridge as the main process implements it. Close requests travel the other way. */
export type BridgeImplementation = Omit<PlatformBridge, 'window'> & {
  window: Omit<PlatformBridge['window'], 'onCloseRequest' | 'onMenuCommand'>;
};

/** Hears of every failed call, with the error as it was thrown. */
type FailureReport = (method: BridgeMethod, error: unknown) => void;

type Handler = (bridge: BridgeImplementation, args: unknown[], report: FailureReport) => Promise<IpcResult<unknown>>;

/**
 * Pairs a method's argument schema with its call, so the call only ever sees arguments that
 * passed the schema. Tuples are exact: a missing or extra argument fails.
 */
function handler<A extends z.ZodTuple>(
  name: BridgeMethod,
  schema: A,
  call: (bridge: BridgeImplementation, args: z.infer<A>) => Promise<unknown>,
): Handler {
  return async (bridge, args, report) => {
    const parsed = schema.safeParse(args);
    if (!parsed.success) {
      const message = `${name}: ${describeIssues(parsed.error)}`;
      report(name, new BridgeError('invalid-argument', message));
      return { ok: false, code: 'invalid-argument', message };
    }
    try {
      return { ok: true, value: await call(bridge, parsed.data) };
    } catch (error) {
      report(name, error);
      if (error instanceof BridgeError) return { ok: false, code: error.code, message: error.message };
      if (STORAGE_FULL_CODES.has(errorCode(error))) {
        return { ok: false, code: 'storage-full', message: `${name} ran out of storage space.` };
      }
      console.error(`Bridge call ${name} failed`, error);
      return { ok: false, code: 'io', message: `${name} failed.` };
    }
  };
}

function describeIssues(error: z.ZodError): string {
  return error.issues.map((issue) => `argument ${issue.path.join('.') || '(all)'}: ${issue.message}`).join('; ');
}

const HANDLERS: Record<BridgeMethod, Handler> = {
  info: handler('info', z.tuple([]), (bridge) => bridge.info()),
  'documents.read': handler(
    'documents.read',
    z.tuple([documentNameSchema, documentVersionSchema.optional()]),
    (bridge, [name, upTo]) => bridge.documents.read(name, upTo),
  ),
  'documents.readBackup': handler('documents.readBackup', z.tuple([documentNameSchema]), (bridge, [name]) =>
    bridge.documents.readBackup(name),
  ),
  'documents.write': handler('documents.write', z.tuple([documentNameSchema, z.string()]), (bridge, [name, text]) =>
    bridge.documents.write(name, text),
  ),
  'documents.setAside': handler(
    'documents.setAside',
    z.tuple([documentNameSchema, documentVersionSchema.optional()]),
    (bridge, [name, newerVersion]) => bridge.documents.setAside(name, newerVersion),
  ),
  'documents.activities': handler('documents.activities', z.tuple([safeIdSchema]), (bridge, [profileId]) =>
    bridge.documents.activities(profileId),
  ),
  'documents.removeProfile': handler('documents.removeProfile', z.tuple([safeIdSchema]), (bridge, [profileId]) =>
    bridge.documents.removeProfile(profileId),
  ),
  'pictures.save': handler(
    'pictures.save',
    z.tuple([safeIdSchema, savePictureInputSchema]),
    (bridge, [profileId, input]) => bridge.pictures.save(profileId, input),
  ),
  'pictures.list': handler('pictures.list', z.tuple([safeIdSchema, picturePlaceSchema]), (bridge, [profileId, where]) =>
    bridge.pictures.list(profileId, where),
  ),
  'pictures.profiles': handler('pictures.profiles', z.tuple([]), (bridge) => bridge.pictures.profiles()),
  'pictures.read': handler(
    'pictures.read',
    z.tuple([safeIdSchema, safeIdSchema, pictureFileSchema]),
    (bridge, [profileId, id, file]) => bridge.pictures.read(profileId, id, file),
  ),
  'pictures.copy': handler(
    'pictures.copy',
    z.tuple([safeIdSchema, safeIdSchema, safeIdSchema.optional()]),
    (bridge, [profileId, id, destinationId]) => bridge.pictures.copy(profileId, id, destinationId),
  ),
  'pictures.trash': handler(
    'pictures.trash',
    z.tuple([safeIdSchema, safeIdSchema, safeIdSchema.optional()]),
    (bridge, [profileId, id, deletionId]) => bridge.pictures.trash(profileId, id, deletionId),
  ),
  'pictures.restore': handler('pictures.restore', z.tuple([safeIdSchema, safeIdSchema]), (bridge, [profileId, id]) =>
    bridge.pictures.restore(profileId, id),
  ),
  'pictures.purge': handler(
    'pictures.purge',
    z.tuple([safeIdSchema, safeIdSchema, safeIdSchema.optional()]),
    (bridge, [profileId, id, deletionId]) => bridge.pictures.purge(profileId, id, deletionId),
  ),
  'works.save': handler(
    'works.save',
    z.tuple([safeIdSchema, workKindSchema, saveWorkInputSchema]),
    (bridge, [profileId, kind, input]) => bridge.works.save(profileId, kind, input),
  ),
  'works.list': handler(
    'works.list',
    z.tuple([safeIdSchema, workKindSchema, workPlaceSchema]),
    (bridge, [profileId, kind, place]) => bridge.works.list(profileId, kind, place),
  ),
  'works.profiles': handler('works.profiles', z.tuple([]), (bridge) => bridge.works.profiles()),
  'works.readData': handler(
    'works.readData',
    z.tuple([safeIdSchema, workKindSchema, safeIdSchema]),
    (bridge, [profileId, kind, id]) => bridge.works.readData(profileId, kind, id),
  ),
  'works.readThumbnail': handler(
    'works.readThumbnail',
    z.tuple([safeIdSchema, workKindSchema, safeIdSchema]),
    (bridge, [profileId, kind, id]) => bridge.works.readThumbnail(profileId, kind, id),
  ),
  'works.listAssets': handler(
    'works.listAssets',
    z.tuple([safeIdSchema, workKindSchema, safeIdSchema]),
    (bridge, [profileId, kind, id]) => bridge.works.listAssets(profileId, kind, id),
  ),
  'works.readAsset': handler(
    'works.readAsset',
    z.tuple([safeIdSchema, workKindSchema, safeIdSchema, safeIdSchema]),
    (bridge, [profileId, kind, id, assetId]) => bridge.works.readAsset(profileId, kind, id, assetId),
  ),
  'works.copy': handler(
    'works.copy',
    z.tuple([safeIdSchema, workKindSchema, safeIdSchema, safeIdSchema.optional()]),
    (bridge, [profileId, kind, id, destinationId]) => bridge.works.copy(profileId, kind, id, destinationId),
  ),
  'works.trash': handler(
    'works.trash',
    z.tuple([safeIdSchema, workKindSchema, safeIdSchema, safeIdSchema.optional()]),
    (bridge, [profileId, kind, id, deletionId]) => bridge.works.trash(profileId, kind, id, deletionId),
  ),
  'works.restore': handler(
    'works.restore',
    z.tuple([safeIdSchema, workKindSchema, safeIdSchema]),
    (bridge, [profileId, kind, id]) => bridge.works.restore(profileId, kind, id),
  ),
  'works.purge': handler(
    'works.purge',
    z.tuple([safeIdSchema, workKindSchema, safeIdSchema, safeIdSchema.optional()]),
    (bridge, [profileId, kind, id, deletionId]) => bridge.works.purge(profileId, kind, id, deletionId),
  ),
  'window.getState': handler('window.getState', z.tuple([]), (bridge) => bridge.window.getState()),
  'window.setFullscreen': handler('window.setFullscreen', z.tuple([z.boolean()]), (bridge, [on]) =>
    bridge.window.setFullscreen(on),
  ),
  'window.setKioskLock': handler('window.setKioskLock', z.tuple([z.boolean()]), (bridge, [on]) =>
    bridge.window.setKioskLock(on),
  ),
  'window.acknowledgeCloseRequest': handler('window.acknowledgeCloseRequest', z.tuple([]), (bridge) =>
    bridge.window.acknowledgeCloseRequest(),
  ),
  'window.quit': handler('window.quit', z.tuple([]), (bridge) => bridge.window.quit()),
  'output.exportPicture': handler(
    'output.exportPicture',
    z.tuple([bytesSchema, exportFileStemSchema]),
    (bridge, [png, fileStem]) => bridge.output.exportPicture(png, fileStem),
  ),
  'output.exportPictures': handler('output.exportPictures', z.tuple([exportedPicturesSchema]), (bridge, [pictures]) =>
    bridge.output.exportPictures(pictures),
  ),
  'backup.save': handler('backup.save', z.tuple([bytesSchema, exportFileStemSchema]), (bridge, [bytes, fileStem]) =>
    bridge.backup.save(bytes, fileStem),
  ),
  'backup.open': handler('backup.open', z.tuple([]), (bridge) => bridge.backup.open()),
  'support.details': handler('support.details', z.tuple([]), (bridge) => bridge.support.details()),
  'support.copyDetails': handler('support.copyDetails', z.tuple([]), (bridge) => bridge.support.copyDetails()),
  'output.printPicture': handler('output.printPicture', z.tuple([bytesSchema]), (bridge, [png]) =>
    bridge.output.printPicture(png),
  ),
};

function isBridgeMethod(method: string): method is BridgeMethod {
  return (BRIDGE_METHODS as readonly string[]).includes(method);
}

/**
 * Validates the arguments of one bridge call and runs it. Never throws: every failure becomes
 * an IpcResult with a code the renderer can act on.
 */
export function handleBridgeCall(
  bridge: BridgeImplementation,
  method: string,
  args: unknown[],
  report: FailureReport = () => undefined,
): Promise<IpcResult<unknown>> {
  if (!isBridgeMethod(method)) {
    return Promise.resolve({ ok: false, code: 'invalid-argument', message: `Unknown method ${method}.` });
  }
  return HANDLERS[method](bridge, args, report);
}

export interface SenderFacts {
  /** The id of the web contents that sent the call. */
  webContentsId: number;
  /** The sending frame's URL, or null when the frame is gone. */
  frameUrl: string | null;
  /** True when the sending frame is the top frame of its page. */
  isMainFrame: boolean;
}

export interface TrustedSender {
  webContentsId: number;
  /** `scheme://host` of every page allowed to call the bridge. */
  origins: readonly string[];
}

/** `scheme://host`. URL.origin is "null" for a scheme Node does not know, such as app:. */
export function originOf(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.host === '' ? null : `${parsed.protocol}//${parsed.host}`;
  } catch {
    return null;
  }
}

/** Only the top frame of the app's own window, showing the app's own page, may call. */
export function isTrustedSender(sender: SenderFacts, trusted: TrustedSender): boolean {
  if (sender.webContentsId !== trusted.webContentsId || !sender.isMainFrame || sender.frameUrl === null) return false;
  const origin = originOf(sender.frameUrl);
  return origin !== null && trusted.origins.includes(origin);
}
