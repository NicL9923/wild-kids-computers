// @vitest-environment node
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { deflateSync } from 'node:zlib';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { checkPng, PICTURE_PNG_LIMITS, THUMBNAIL_PNG_LIMITS } from './pngCheck.ts';
import { crc32 } from './zip.ts';

const SIGNATURE = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i += 1) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function rawPng(options: {
  width: number;
  height: number;
  bitDepth?: number;
  colorType?: number;
  interlace?: number;
  rawScanlines: Uint8Array;
  idatSplit?: number;
  plte?: Uint8Array;
  compressionLevel?: number;
  extraChunks?: Uint8Array[];
}): Uint8Array {
  const ihdr = new Uint8Array(13);
  const view = new DataView(ihdr.buffer);
  view.setUint32(0, options.width);
  view.setUint32(4, options.height);
  ihdr[8] = options.bitDepth ?? 8;
  ihdr[9] = options.colorType ?? 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = options.interlace ?? 0;
  const zlibData = new Uint8Array(deflateSync(options.rawScanlines, { level: options.compressionLevel ?? 6 }));
  const idatChunks =
    options.idatSplit === undefined
      ? [chunk('IDAT', zlibData)]
      : [chunk('IDAT', zlibData.subarray(0, options.idatSplit)), chunk('IDAT', zlibData.subarray(options.idatSplit))];
  return concat(
    SIGNATURE,
    chunk('IHDR', ihdr),
    ...(options.plte === undefined ? [] : [chunk('PLTE', options.plte)]),
    ...(options.extraChunks ?? []),
    ...idatChunks,
    chunk('IEND', new Uint8Array(0)),
  );
}

function pngjsSample(width: number, height: number, colorType: 0 | 2 | 4 | 6): Uint8Array {
  const img = new PNG({ width, height, colorType });
  for (let i = 0; i < img.data.length; i += 4) {
    img.data[i] = (i * 3) & 0xff;
    img.data[i + 1] = (i * 5) & 0xff;
    img.data[i + 2] = (i * 7) & 0xff;
    img.data[i + 3] = 255;
  }
  return new Uint8Array(PNG.sync.write(img, { colorType }));
}

describe('checkPng', () => {
  it('accepts valid PNGs from pngjs and the 0.4.0 fixture', () => {
    for (const colorType of [0, 2, 4, 6] as const) {
      expect(checkPng(pngjsSample(16, 12, colorType), PICTURE_PNG_LIMITS)).toEqual({
        ok: true,
        width: 16,
        height: 12,
      });
    }
    // 9x9 RGBA Adam7 interlaced passes computed from the PNG spec formula.
    const adam7Passes = [
      [2, 2],
      [1, 2],
      [3, 1],
      [2, 3],
      [5, 2],
      [4, 5],
      [9, 4],
    ] as const;
    const totalBytes = adam7Passes.reduce((sum, [pw, ph]) => sum + ph * (1 + pw * 4), 0);
    const interlaced = rawPng({
      width: 9,
      height: 9,
      interlace: 1,
      rawScanlines: new Uint8Array(totalBytes),
    });
    expect(checkPng(interlaced, PICTURE_PNG_LIMITS)).toEqual({
      ok: true,
      width: 9,
      height: 9,
    });
    const fixture = new Uint8Array(
      readFileSync(path.join(import.meta.dirname, 'fixtures/0.4.0/profile/kid-fox/pictures/pic-sun.png')),
    );
    expect(checkPng(fixture, PICTURE_PNG_LIMITS)).toEqual({ ok: true, width: 1, height: 1 });
    expect(checkPng(fixture, THUMBNAIL_PNG_LIMITS)).toEqual({ ok: true, width: 1, height: 1 });
  });

  it('accepts stored (uncompressed) blocks, multiple IDAT chunks, indexed PNGs, and tEXt chunks', () => {
    // 2x2 RGBA stored uncompressed (level 0).
    const stored = rawPng({
      width: 2,
      height: 2,
      rawScanlines: new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 0, 9, 10, 11, 12, 13, 14, 15, 16]),
      compressionLevel: 0,
      idatSplit: 10,
      extraChunks: [chunk('tEXt', new TextEncoder().encode('note\0ok'))],
    });
    expect(checkPng(stored, PICTURE_PNG_LIMITS)).toEqual({ ok: true, width: 2, height: 2 });

    // 2x2 indexed color (colorType 3, bitDepth 8).
    const indexed = rawPng({
      width: 2,
      height: 2,
      bitDepth: 8,
      colorType: 3,
      plte: new Uint8Array([255, 0, 0, 0, 255, 0]),
      rawScanlines: new Uint8Array([0, 0, 1, 0, 1, 0]),
    });
    expect(checkPng(indexed, PICTURE_PNG_LIMITS)).toEqual({ ok: true, width: 2, height: 2 });
  });

  it('accepts dynamic Huffman and fixed Huffman blocks from larger images', () => {
    const img = new PNG({ width: 120, height: 80 });
    for (let y = 0; y < 80; y += 1) {
      for (let x = 0; x < 120; x += 1) {
        const idx = (y * 120 + x) * 4;
        img.data[idx] = (x * 17 + y * 3) & 0xff;
        img.data[idx + 1] = (x * 5 + y * 19) & 0xff;
        img.data[idx + 2] = (x ^ y) & 0xff;
        img.data[idx + 3] = 255;
      }
    }
    const bytes = new Uint8Array(PNG.sync.write(img));
    expect(checkPng(bytes, THUMBNAIL_PNG_LIMITS)).toEqual({ ok: true, width: 120, height: 80 });
  });

  it('rejects signature-only bytes, fake 9-byte PNGs, bad CRCs, trailing bytes, and invalid filters', () => {
    expect(checkPng(SIGNATURE, PICTURE_PNG_LIMITS).ok).toBe(false);
    expect(checkPng(Uint8Array.from([...SIGNATURE, 1]), PICTURE_PNG_LIMITS).ok).toBe(false);

    const valid = pngjsSample(4, 4, 6);
    const badCrc = valid.slice();
    badCrc[badCrc.length - 1] = (badCrc.at(-1) ?? 0) ^ 0xff;
    expect(checkPng(badCrc, PICTURE_PNG_LIMITS).ok).toBe(false);

    const trailing = concat(valid, Uint8Array.from([0]));
    expect(checkPng(trailing, PICTURE_PNG_LIMITS).ok).toBe(false);

    const badFilter = rawPng({
      width: 1,
      height: 1,
      rawScanlines: new Uint8Array([5, 0, 0, 0, 255]),
    });
    expect(checkPng(badFilter, PICTURE_PNG_LIMITS).ok).toBe(false);
  });

  it('rejects PNGs over byte, dimension, or pixel limits', () => {
    const sample = pngjsSample(4, 4, 6);
    expect(checkPng(sample, { ...PICTURE_PNG_LIMITS, maxBytes: sample.length - 1 }).ok).toBe(false);
    expect(checkPng(sample, { ...PICTURE_PNG_LIMITS, maxWidth: 3 }).ok).toBe(false);
    expect(checkPng(sample, { ...PICTURE_PNG_LIMITS, maxHeight: 3 }).ok).toBe(false);
    expect(checkPng(sample, { ...PICTURE_PNG_LIMITS, maxPixels: 15 }).ok).toBe(false);
  });

  it('rejects decompression bombs where IDAT inflates past IHDR scanline length', () => {
    const bomb = rawPng({
      width: 1,
      height: 1,
      rawScanlines: new Uint8Array(1024),
    });
    expect(checkPng(bomb, PICTURE_PNG_LIMITS).ok).toBe(false);
  });

  it('rejects corrupted Adler-32 checksums and non-consecutive IDAT chunks', () => {
    const ihdr = new Uint8Array(13);
    const view = new DataView(ihdr.buffer);
    view.setUint32(0, 1);
    view.setUint32(4, 1);
    ihdr[8] = 8;
    ihdr[9] = 6;
    const goodZlib = new Uint8Array(deflateSync(new Uint8Array([0, 1, 2, 3, 255])));
    const badAdler = goodZlib.slice();
    badAdler[badAdler.length - 1] = (badAdler.at(-1) ?? 0) ^ 1;
    expect(
      checkPng(
        concat(SIGNATURE, chunk('IHDR', ihdr), chunk('IDAT', badAdler), chunk('IEND', new Uint8Array(0))),
        PICTURE_PNG_LIMITS,
      ).ok,
    ).toBe(false);

    const split = concat(
      SIGNATURE,
      chunk('IHDR', ihdr),
      chunk('IDAT', goodZlib.subarray(0, 2)),
      chunk('tEXt', new TextEncoder().encode('x\0y')),
      chunk('IDAT', goodZlib.subarray(2)),
      chunk('IEND', new Uint8Array(0)),
    );
    expect(checkPng(split, PICTURE_PNG_LIMITS).ok).toBe(false);
  });
});
