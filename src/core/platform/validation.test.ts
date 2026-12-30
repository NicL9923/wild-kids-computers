import { describe, expect, it } from 'vitest';
import { BridgeError } from './bridge.ts';
import { MAX_DOCUMENT_BYTES, MAX_PICTURE_BYTES, MAX_THUMBNAIL_BYTES } from './limits.ts';
import {
  assertStoredDocumentText,
  assertStoredPng,
  bytesSchema,
  documentNameSchema,
  exportFileStemSchema,
  pictureByteLimit,
  pictureFileSchema,
  picturePlaceSchema,
  requireBoolean,
  requireDocumentName,
  requireDocumentText,
  requireExportFileStem,
  requireInputPng,
  requirePictureFile,
  requirePicturePlace,
  requireSafeId,
  requireSavePictureInput,
  safeIdSchema,
  savePictureInputSchema,
} from './validation.ts';

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const validPng = (marker = 1) => Uint8Array.from([...SIGNATURE, marker]);
const sizedPng = (length: number) => {
  const bytes = new Uint8Array(length);
  bytes.set(SIGNATURE);
  return bytes;
};

function caughtBridgeError(fn: () => unknown): { code: string; message: string } {
  try {
    fn();
  } catch (error) {
    if (error instanceof BridgeError) return { code: error.code, message: error.message };
    throw error;
  }
  throw new Error('Expected BridgeError, but call succeeded.');
}

describe('pictureByteLimit', () => {
  it('returns the cap for each picture file kind', () => {
    expect(pictureByteLimit('picture')).toBe(MAX_PICTURE_BYTES);
    expect(pictureByteLimit('thumbnail')).toBe(MAX_THUMBNAIL_BYTES);
  });
});

describe('requireDocumentName', () => {
  it('returns valid document names', () => {
    expect(requireDocumentName('app')).toBe('app');
    expect(requireDocumentName('profile/p1/activity/find-the-key')).toBe('profile/p1/activity/find-the-key');
  });

  it.each(['../app', 'profile/A/settings', 42, null])('rejects %j with invalid-argument', (bad) => {
    expect(caughtBridgeError(() => requireDocumentName(bad))).toEqual({
      code: 'invalid-argument',
      message: `Unknown document name ${JSON.stringify(bad)}.`,
    });
  });
});

describe('requireDocumentText and assertStoredDocumentText', () => {
  it('accepts strings up to MAX_DOCUMENT_BYTES in UTF-8 bytes', () => {
    const exact = 'x'.repeat(MAX_DOCUMENT_BYTES);
    expect(requireDocumentText('app', exact)).toBe(exact);
    expect(assertStoredDocumentText('app', exact)).toBe(exact);
  });

  it('rejects non-string values with distinct codes for input vs stored data', () => {
    expect(caughtBridgeError(() => requireDocumentText('app', 42))).toEqual({
      code: 'invalid-argument',
      message: 'A document is text.',
    });
    expect(caughtBridgeError(() => assertStoredDocumentText('app', null))).toEqual({
      code: 'io',
      message: 'The saved app document is not text.',
    });
  });

  it('rejects multibyte strings one byte past MAX_DOCUMENT_BYTES with too-large', () => {
    const over = 'é'.repeat(MAX_DOCUMENT_BYTES / 2) + 'x';
    expect(caughtBridgeError(() => requireDocumentText('app', over))).toEqual({
      code: 'too-large',
      message: `The app document is over ${MAX_DOCUMENT_BYTES} bytes.`,
    });
    expect(caughtBridgeError(() => assertStoredDocumentText('app', over))).toEqual({
      code: 'too-large',
      message: `The saved app document is over ${MAX_DOCUMENT_BYTES} bytes.`,
    });
  });
});

describe('requireSafeId, requirePicturePlace, requirePictureFile, requireBoolean, requireExportFileStem', () => {
  it('accepts valid values and rejects invalid ones with invalid-argument and reason', () => {
    expect(requireSafeId('fox-1', 'profileId')).toBe('fox-1');
    expect(caughtBridgeError(() => requireSafeId('../x', 'profileId'))).toEqual({
      code: 'invalid-argument',
      message: 'profileId is not a safe id.',
    });

    expect(requirePicturePlace('gallery')).toBe('gallery');
    expect(requirePicturePlace('trash')).toBe('trash');
    expect(requirePicturePlace('deleted')).toBe('deleted');
    expect(caughtBridgeError(() => requirePicturePlace('recycle'))).toEqual({
      code: 'invalid-argument',
      message: 'place must be gallery, trash, or deleted.',
    });

    expect(requirePictureFile('picture')).toBe('picture');
    expect(requirePictureFile('thumbnail')).toBe('thumbnail');
    expect(caughtBridgeError(() => requirePictureFile('original'))).toEqual({
      code: 'invalid-argument',
      message: 'file must be picture or thumbnail.',
    });

    expect(requireBoolean(true, 'kioskLock')).toBe(true);
    expect(requireBoolean(false, 'kioskLock')).toBe(false);
    expect(caughtBridgeError(() => requireBoolean('yes', 'kioskLock'))).toEqual({
      code: 'invalid-argument',
      message: 'kioskLock must be true or false.',
    });

    expect(requireExportFileStem('My picture')).toBe('My picture');
    expect(caughtBridgeError(() => requireExportFileStem('../escape'))).toEqual({
      code: 'invalid-argument',
      message: 'The file name is not allowed.',
    });
  });
});

describe('requireInputPng', () => {
  it('accepts valid PNGs at the exact byte caps', () => {
    const pic = sizedPng(MAX_PICTURE_BYTES);
    const thumb = sizedPng(MAX_THUMBNAIL_BYTES);
    expect(requireInputPng(pic, 'picture')).toBe(pic);
    expect(requireInputPng(thumb, 'thumbnail')).toBe(thumb);
  });

  it.each([
    ['non-bytes picture', [1, 2, 3], 'picture', 'invalid-argument', 'The picture must be bytes.'],
    ['non-bytes thumbnail', 'png', 'thumbnail', 'invalid-argument', 'The thumbnail must be bytes.'],
    [
      'picture over cap',
      sizedPng(MAX_PICTURE_BYTES + 1),
      'picture',
      'too-large',
      `The picture is over ${MAX_PICTURE_BYTES} bytes.`,
    ],
    [
      'thumbnail over cap',
      sizedPng(MAX_THUMBNAIL_BYTES + 1),
      'thumbnail',
      'too-large',
      `The thumbnail is over ${MAX_THUMBNAIL_BYTES} bytes.`,
    ],
    ['non-PNG picture', Uint8Array.from([1, 2, 3]), 'picture', 'invalid-argument', 'The picture is not a PNG file.'],
    [
      'non-PNG thumbnail',
      Uint8Array.from([1, 2, 3]),
      'thumbnail',
      'invalid-argument',
      'The thumbnail is not a PNG file.',
    ],
  ] as const)('rejects %s', (_label, bytes, file, code, message) => {
    expect(caughtBridgeError(() => requireInputPng(bytes, file))).toEqual({ code, message });
  });
});

describe('assertStoredPng', () => {
  it('accepts valid stored PNGs at the exact byte caps', () => {
    const pic = sizedPng(MAX_PICTURE_BYTES);
    const thumb = sizedPng(MAX_THUMBNAIL_BYTES);
    expect(assertStoredPng(pic, 'picture', 'pic-1')).toBe(pic);
    expect(assertStoredPng(thumb, 'thumbnail', 'pic-1')).toBe(thumb);
  });

  it.each([
    ['non-bytes', 'corrupt', 'picture', 'io', 'The saved picture for picture pic-1 is not bytes.'],
    [
      'picture over cap',
      sizedPng(MAX_PICTURE_BYTES + 1),
      'picture',
      'too-large',
      `The saved picture is over ${MAX_PICTURE_BYTES} bytes.`,
    ],
    [
      'thumbnail over cap',
      sizedPng(MAX_THUMBNAIL_BYTES + 1),
      'thumbnail',
      'too-large',
      `The saved thumbnail is over ${MAX_THUMBNAIL_BYTES} bytes.`,
    ],
    [
      'non-PNG picture',
      Uint8Array.from([1, 2, 3]),
      'picture',
      'io',
      'The saved picture for picture pic-1 is not a PNG file.',
    ],
    [
      'non-PNG thumbnail',
      Uint8Array.from([1, 2, 3]),
      'thumbnail',
      'io',
      'The saved thumbnail for picture pic-1 is not a PNG file.',
    ],
  ] as const)('rejects %s', (_label, bytes, file, code, message) => {
    expect(caughtBridgeError(() => assertStoredPng(bytes, file, 'pic-1'))).toEqual({ code, message });
  });
});

describe('requireSavePictureInput', () => {
  it('accepts valid input with and without id', () => {
    const png = validPng(1);
    const thumbnail = validPng(2);
    expect(requireSavePictureInput({ png, thumbnail })).toEqual({ png, thumbnail });
    expect(requireSavePictureInput({ id: 'pic-1', png, thumbnail })).toEqual({ id: 'pic-1', png, thumbnail });
  });

  it.each([
    ['null', null, 'invalid-argument', 'input:'],
    ['unknown keys', { png: validPng(1), thumbnail: validPng(2), path: '/etc/x' }, 'invalid-argument', 'Unrecognized'],
    ['unsafe id', { id: '../x', png: validPng(1), thumbnail: validPng(2) }, 'invalid-argument', 'id: not a safe id'],
    ['non-bytes png', { png: [1], thumbnail: validPng(2) }, 'invalid-argument', 'png: expected bytes'],
    ['non-PNG png', { png: Uint8Array.from([1, 2]), thumbnail: validPng(2) }, 'invalid-argument', 'not a PNG'],
    ['non-PNG thumbnail', { png: validPng(1), thumbnail: Uint8Array.from([1, 2]) }, 'invalid-argument', 'not a PNG'],
    [
      'oversized picture',
      { png: sizedPng(MAX_PICTURE_BYTES + 1), thumbnail: validPng(2) },
      'too-large',
      `over ${MAX_PICTURE_BYTES}`,
    ],
    [
      'oversized thumbnail',
      { png: validPng(1), thumbnail: sizedPng(MAX_THUMBNAIL_BYTES + 1) },
      'too-large',
      `over ${MAX_THUMBNAIL_BYTES}`,
    ],
  ])('rejects %s', (_label, input, code, detail) => {
    const err = caughtBridgeError(() => requireSavePictureInput(input));
    expect(err.code).toBe(code);
    expect(err.message).toContain(detail);
  });
});

describe('shared Zod schemas', () => {
  it('expose the exact messages the IPC boundary reports', () => {
    expect(documentNameSchema.safeParse('../app').error?.issues[0]?.message).toBe('not a known document name');
    expect(safeIdSchema.safeParse('Bad').error?.issues[0]?.message).toBe('not a safe id');
    expect(bytesSchema.safeParse([]).error?.issues[0]?.message).toBe('expected bytes');
    expect(picturePlaceSchema.safeParse('gallery').success).toBe(true);
    expect(pictureFileSchema.safeParse('thumbnail').success).toBe(true);
    expect(exportFileStemSchema.safeParse('../a').error?.issues[0]?.message).toBe('not an allowed file name');
    expect(savePictureInputSchema.safeParse({ png: validPng(), thumbnail: validPng(), extra: 1 }).success).toBe(false);
  });
});
