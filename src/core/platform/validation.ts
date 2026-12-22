import { z } from 'zod';
import {
  BridgeError,
  isPictureFile,
  PICTURE_FILES,
  type ExportedPicture,
  type PictureFile,
  type SavePictureInput,
} from './bridge.ts';
import {
  hasPngSignature,
  MAX_BACKUP_BYTES,
  MAX_DOCUMENT_BYTES,
  MAX_EXPORT_PICTURES,
  MAX_PICTURE_BYTES,
  MAX_THUMBNAIL_BYTES,
  utf8ByteLength,
} from './limits.ts';
import {
  isDocumentName,
  isExportFileStem,
  isPicturePlace,
  isSafeId,
  PICTURE_PLACES,
  type DocumentName,
  type PicturePlace,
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
export const bytesSchema = z.instanceof(Uint8Array, { message: 'expected bytes' });
export const picturePlaceSchema = z.enum(PICTURE_PLACES);
export const pictureFileSchema = z.enum(PICTURE_FILES);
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
  .strict();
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
