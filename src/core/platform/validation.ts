import { z } from 'zod';
import {
  BridgeError,
  isPictureFile,
  PICTURE_FILES,
  type ExportedPicture,
  type PictureFile,
  type SavePictureInput,
  type SaveWorkInput,
} from './bridge.ts';
import {
  hasPngSignature,
  MAX_BACKUP_BYTES,
  MAX_DOCUMENT_BYTES,
  MAX_EXPORT_PICTURES,
  MAX_PICTURE_BYTES,
  MAX_THUMBNAIL_BYTES,
  MAX_WORK_ASSETS,
  utf8ByteLength,
} from './limits.ts';
import {
  isDocumentName,
  isExportFileStem,
  isPicturePlace,
  isSafeId,
  isWorkKind,
  isWorkPlace,
  PICTURE_PLACES,
  WORK_KINDS,
  WORK_PLACES,
  type DocumentName,
  type PicturePlace,
  type WorkKind,
  type WorkPlace,
} from './names.ts';

/**
 * Single source of truth for PlatformBridge argument, size-cap, and PNG-signature checks.
 * Both the Electron main process (bridgeHandlers, fileStore, outputChecks) and the browser
 * bridge validate against these rules so every implementation rejects the same bad inputs with
 * the same BridgeError codes.
 */

export const documentNameSchema = z.string().refine(isDocumentName, 'not a known document name');
export const safeIdSchema = z.string().refine(isSafeId, 'not a safe id');
export const documentVersionSchema = z.int().min(0).max(1_000_000);
export const bytesSchema = z.instanceof(Uint8Array, { error: 'expected bytes' });
export const picturePlaceSchema = z.enum(PICTURE_PLACES);
export const pictureFileSchema = z.enum(PICTURE_FILES);
export const workKindSchema = z.enum(WORK_KINDS);
export const workPlaceSchema = z.enum(WORK_PLACES);
export const exportFileStemSchema = z.string().refine(isExportFileStem, 'not an allowed file name');

/** The range of a JavaScript date, past the epoch. */
export const timestampSchema = z.int().min(0).max(8_640_000_000_000_000);
export const savePictureInputSchema = z
  .object({
    id: safeIdSchema.optional(),
    png: bytesSchema,
    thumbnail: bytesSchema,
    updatedAt: timestampSchema.optional(),
  })
  .strict()
  .transform(({ id, updatedAt, png, thumbnail }): SavePictureInput => ({
    png,
    thumbnail,
    ...(id !== undefined ? { id } : {}),
    ...(updatedAt !== undefined ? { updatedAt } : {}),
  }));
export const saveWorkInputSchema = z
  .object({
    id: safeIdSchema.optional(),
    data: z.string(),
    thumbnail: bytesSchema,
    putAssets: z.record(safeIdSchema, bytesSchema).optional(),
    updatedAt: timestampSchema.optional(),
  })
  .strict()
  .transform(({ id, putAssets, updatedAt, data, thumbnail }): SaveWorkInput => ({
    data,
    thumbnail,
    ...(id !== undefined ? { id } : {}),
    ...(putAssets !== undefined ? { putAssets } : {}),
    ...(updatedAt !== undefined ? { updatedAt } : {}),
  }));
export const exportedPicturesSchema = z
  .array(z.object({ png: bytesSchema, fileStem: exportFileStemSchema }).strict())
  .min(1)
  .max(MAX_EXPORT_PICTURES);

export function pictureByteLimit(file: PictureFile): number {
  return file === 'picture' ? MAX_PICTURE_BYTES : MAX_THUMBNAIL_BYTES;
}

export function requireDocumentName(name: unknown): DocumentName {
  if (!isDocumentName(name)) {
    throw new BridgeError('invalid-argument', `Unknown document name ${JSON.stringify(name)}.`);
  }
  return name;
}

export function requireDocumentText(name: DocumentName, text: unknown): string {
  if (typeof text !== 'string') throw new BridgeError('invalid-argument', 'A document is text.');
  if (utf8ByteLength(text) > MAX_DOCUMENT_BYTES) {
    throw new BridgeError('too-large', `The ${name} document is over ${MAX_DOCUMENT_BYTES} bytes.`);
  }
  return text;
}

export function assertStoredDocumentText(name: DocumentName, text: unknown): string {
  if (typeof text !== 'string') throw new BridgeError('io', `The saved ${name} document is not text.`);
  if (utf8ByteLength(text) > MAX_DOCUMENT_BYTES) {
    throw new BridgeError('too-large', `The saved ${name} document is over ${MAX_DOCUMENT_BYTES} bytes.`);
  }
  return text;
}

export function requireSafeId(value: unknown, label: string): string {
  if (!isSafeId(value)) throw new BridgeError('invalid-argument', `${label} is not a safe id.`);
  return value;
}

export function requireCopyId(sourceId: string, destinationId: unknown): string {
  const id = requireSafeId(destinationId, 'destinationId');
  if (id === sourceId) throw new BridgeError('invalid-argument', 'A copy needs a different id.');
  return id;
}

export function requirePicturePlace(value: unknown): PicturePlace {
  if (!isPicturePlace(value)) throw new BridgeError('invalid-argument', 'place must be gallery, trash, or deleted.');
  return value;
}

export function requirePictureFile(value: unknown): PictureFile {
  if (!isPictureFile(value)) throw new BridgeError('invalid-argument', 'file must be picture or thumbnail.');
  return value;
}

/** An optional document version, as `read` and `setAside` take one. */
export function requireDocumentVersion(value: unknown): number | undefined {
  const parsed = documentVersionSchema.optional().safeParse(value);
  if (!parsed.success) throw new BridgeError('invalid-argument', 'version must be a whole number.');
  return parsed.data;
}

export function requireBoolean(value: unknown, label: string): boolean {
  if (typeof value !== 'boolean') throw new BridgeError('invalid-argument', `${label} must be true or false.`);
  return value;
}

export function requireExportFileStem(value: unknown): string {
  if (!isExportFileStem(value)) throw new BridgeError('invalid-argument', 'The file name is not allowed.');
  return value;
}

export function requireInputPng(bytes: unknown, file: PictureFile): Uint8Array {
  if (!(bytes instanceof Uint8Array)) throw new BridgeError('invalid-argument', `The ${file} must be bytes.`);
  const max = pictureByteLimit(file);
  if (bytes.length > max) throw new BridgeError('too-large', `The ${file} is over ${max} bytes.`);
  if (!hasPngSignature(bytes)) throw new BridgeError('invalid-argument', `The ${file} is not a PNG file.`);
  return bytes;
}

export function requireSavePictureInput(input: unknown): SavePictureInput {
  const parsed = savePictureInputSchema.safeParse(input);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'input'}: ${issue.message}`)
      .join('; ');
    throw new BridgeError('invalid-argument', `Invalid picture input (${detail}).`);
  }
  requireInputPng(parsed.data.png, 'picture');
  requireInputPng(parsed.data.thumbnail, 'thumbnail');
  return parsed.data;
}

/** The pictures of one export: some, not too many or too large together, each a PNG with a name. */
export function requireExportedPictures(input: unknown): ExportedPicture[] {
  const parsed = exportedPicturesSchema.safeParse(input);
  if (!parsed.success) throw new BridgeError('invalid-argument', 'Invalid list of pictures to export.');
  let total = 0;
  for (const { png } of parsed.data) total += requireInputPng(png, 'picture').length;
  if (total > MAX_BACKUP_BYTES) throw new BridgeError('too-large', 'The pictures are too large to export at once.');
  return parsed.data;
}

export function requireBackupBytes(value: unknown): Uint8Array {
  if (!(value instanceof Uint8Array)) throw new BridgeError('invalid-argument', 'A backup must be bytes.');
  if (value.length > MAX_BACKUP_BYTES) {
    throw new BridgeError('too-large', `A backup is at most ${MAX_BACKUP_BYTES} bytes.`);
  }
  return value;
}

export function assertStoredPng(bytes: unknown, file: PictureFile, id: string): Uint8Array {
  if (!(bytes instanceof Uint8Array)) {
    throw new BridgeError('io', `The saved ${file} for picture ${id} is not bytes.`);
  }
  const max = pictureByteLimit(file);
  if (bytes.length > max) throw new BridgeError('too-large', `The saved ${file} is over ${max} bytes.`);
  if (!hasPngSignature(bytes)) {
    throw new BridgeError('io', `The saved ${file} for picture ${id} is not a PNG file.`);
  }
  return bytes;
}

export function requireWorkKind(value: unknown): WorkKind {
  if (!isWorkKind(value)) throw new BridgeError('invalid-argument', 'Unknown work kind.');
  return value;
}

export function requireWorkPlace(value: unknown): WorkPlace {
  if (!isWorkPlace(value)) throw new BridgeError('invalid-argument', 'place must be saved, trash, or deleted.');
  return value;
}

function requireWorkData(kind: WorkKind, text: unknown): string {
  if (typeof text !== 'string') throw new BridgeError('invalid-argument', 'Work data must be text.');
  if (utf8ByteLength(text) > MAX_DOCUMENT_BYTES) {
    throw new BridgeError('too-large', `The ${kind} data is over ${MAX_DOCUMENT_BYTES} bytes.`);
  }
  return text;
}

export function assertStoredWorkData(kind: WorkKind, text: unknown): string {
  if (typeof text !== 'string') throw new BridgeError('io', `The saved ${kind} data is not text.`);
  if (utf8ByteLength(text) > MAX_DOCUMENT_BYTES) {
    throw new BridgeError('too-large', `The saved ${kind} data is over ${MAX_DOCUMENT_BYTES} bytes.`);
  }
  return text;
}

function requireWorkAssetBytes(bytes: unknown, assetId: string): Uint8Array {
  if (!(bytes instanceof Uint8Array)) {
    throw new BridgeError('invalid-argument', `Asset ${assetId} must be bytes.`);
  }
  if (bytes.length > MAX_PICTURE_BYTES) {
    throw new BridgeError('too-large', `Asset ${assetId} is over ${MAX_PICTURE_BYTES} bytes.`);
  }
  if (!hasPngSignature(bytes)) {
    throw new BridgeError('invalid-argument', `Asset ${assetId} is not a PNG file.`);
  }
  return bytes;
}

export function assertStoredWorkAsset(bytes: unknown, assetId: string): Uint8Array {
  if (!(bytes instanceof Uint8Array)) {
    throw new BridgeError('io', `The saved asset ${assetId} is not bytes.`);
  }
  if (bytes.length > MAX_PICTURE_BYTES) {
    throw new BridgeError('too-large', `The saved asset ${assetId} is over ${MAX_PICTURE_BYTES} bytes.`);
  }
  if (!hasPngSignature(bytes)) {
    throw new BridgeError('io', `The saved asset ${assetId} is not a PNG file.`);
  }
  return bytes;
}

export function requireSaveWorkInput(kind: WorkKind, input: unknown): SaveWorkInput {
  const parsed = saveWorkInputSchema.safeParse(input);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'input'}: ${issue.message}`)
      .join('; ');
    throw new BridgeError('invalid-argument', `Invalid work input (${detail}).`);
  }
  requireWorkData(kind, parsed.data.data);
  requireInputPng(parsed.data.thumbnail, 'thumbnail');
  const assetEntries = Object.entries(parsed.data.putAssets ?? {});
  if (assetEntries.length > MAX_WORK_ASSETS) {
    throw new BridgeError('too-large', `A ${kind} holds at most ${MAX_WORK_ASSETS} assets.`);
  }
  for (const [assetId, bytes] of assetEntries) requireWorkAssetBytes(bytes, assetId);
  return parsed.data;
}
