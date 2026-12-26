import { MAX_PICTURE_BYTES, MAX_THUMBNAIL_BYTES } from '../platform/limits.ts';
import { crc32 } from './zip.ts';

/**
 * Pure TypeScript PNG structure and decode verifier (no DOM, no Node, no dependencies).
 * Checks signature, chunk lengths and CRCs, IHDR geometry and color format, consecutive IDATs,
 * exact RFC 1950/1951 decompression bounded by the expected scanline length, scanline filter
 * bytes, Adler-32 checksum, and IEND termination.
 */

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

const MAX_PICTURE_DIMENSION = 4096;
const MAX_PICTURE_PIXELS = 8_000_000;
const MAX_THUMBNAIL_DIMENSION = 1024;
const MAX_THUMBNAIL_PIXELS = 1_000_000;

export interface PngLimits {
  readonly maxBytes: number;
  readonly maxWidth: number;
  readonly maxHeight: number;
  readonly maxPixels: number;
}

export const PICTURE_PNG_LIMITS: PngLimits = {
  maxBytes: MAX_PICTURE_BYTES,
  maxWidth: MAX_PICTURE_DIMENSION,
  maxHeight: MAX_PICTURE_DIMENSION,
  maxPixels: MAX_PICTURE_PIXELS,
};

export const THUMBNAIL_PNG_LIMITS: PngLimits = {
  maxBytes: MAX_THUMBNAIL_BYTES,
  maxWidth: MAX_THUMBNAIL_DIMENSION,
  maxHeight: MAX_THUMBNAIL_DIMENSION,
  maxPixels: MAX_THUMBNAIL_PIXELS,
};

export type PngCheckResult =
  | { readonly ok: true; readonly width: number; readonly height: number }
  | { readonly ok: false; readonly reason: string };

const CHANNELS_BY_COLOR_TYPE: Readonly<Record<number, number>> = {
  0: 1,
  2: 3,
  3: 1,
  4: 2,
  6: 4,
};

const VALID_BIT_DEPTHS: Readonly<Record<number, readonly number[]>> = {
  0: [1, 2, 4, 8, 16],
  2: [8, 16],
  3: [1, 2, 4, 8],
  4: [8, 16],
  6: [8, 16],
};

const ADAM7_PASSES: ReadonlyArray<readonly [number, number, number, number]> = [
  [0, 0, 8, 8],
  [4, 0, 8, 8],
  [0, 4, 4, 8],
  [2, 0, 4, 4],
  [0, 2, 2, 4],
  [1, 0, 2, 2],
  [0, 1, 1, 2],
];

const LENGTH_BASE = [
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258,
] as const;
const LENGTH_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0] as const;
const DIST_BASE = [
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145,
  8193, 12289, 16385, 24577,
] as const;
const DIST_EXTRA = [
  0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13,
] as const;
const CODE_LENGTH_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15] as const;

const MAX_CODE_BITS = 15;

interface HuffmanTable {
  readonly counts: Int32Array;
  readonly symbols: Int32Array;
}

/** Builds a canonical Huffman table from bit lengths, returning null for over/under-subscribed trees. */
function buildHuffman(lengths: readonly number[], allowSingle = false): HuffmanTable | null {
  const counts = new Int32Array(MAX_CODE_BITS + 1);
  for (const len of lengths) {
    if (len < 0 || len > MAX_CODE_BITS) return null;
    counts[len] = (counts[len] ?? 0) + 1;
  }
  if (counts[0] === lengths.length) {
    // An all-zero distance alphabet is allowed in RFC 1951 (when no back-references occur).
    return allowSingle ? { counts, symbols: new Int32Array(0) } : null;
  }
  let left = 1;
  for (let bits = 1; bits <= MAX_CODE_BITS; bits += 1) {
    left = (left << 1) - (counts[bits] ?? 0);
    if (left < 0) return null;
  }
  if (left > 0) {
    // Single-symbol trees (e.g., distance tree with one code of length 1) are permitted by RFC 1951.
    const nonZero = lengths.filter((len) => len > 0);
    if (!(allowSingle && nonZero.length === 1 && nonZero[0] === 1)) return null;
  }
  const offsets = new Int32Array(MAX_CODE_BITS + 1);
  for (let bits = 1; bits < MAX_CODE_BITS; bits += 1) {
    offsets[bits + 1] = (offsets[bits] ?? 0) + (counts[bits] ?? 0);
  }
  const symbols = new Int32Array(lengths.length);
  for (let sym = 0; sym < lengths.length; sym += 1) {
    const len = lengths[sym] ?? 0;
    if (len > 0) {
      const idx = offsets[len] ?? 0;
      symbols[idx] = sym;
      offsets[len] = idx + 1;
    }
  }
  return { counts, symbols };
}

const FIXED_LIT_LEN: HuffmanTable = (() => {
  const lengths = Array.from({ length: 288 }, () => 0);
  for (let i = 0; i <= 143; i += 1) lengths[i] = 8;
  for (let i = 144; i <= 255; i += 1) lengths[i] = 9;
  for (let i = 256; i <= 279; i += 1) lengths[i] = 7;
  for (let i = 280; i <= 287; i += 1) lengths[i] = 8;
  const table = buildHuffman(lengths);
  if (table === null) throw new Error('Failed to build fixed literal Huffman table.');
  return table;
})();

const FIXED_DIST: HuffmanTable = (() => {
  const table = buildHuffman(Array.from({ length: 32 }, () => 5));
  if (table === null) throw new Error('Failed to build fixed distance Huffman table.');
  return table;
})();

class BitReader {
  private readonly data: Uint8Array;
  private bytePos: number;
  private bitBuf = 0;
  private bitCount = 0;

  constructor(data: Uint8Array, start: number) {
    this.data = data;
    this.bytePos = start;
  }

  readBits(count: number): number | null {
    while (this.bitCount < count) {
      if (this.bytePos >= this.data.length) return null;
      this.bitBuf |= (this.data[this.bytePos] ?? 0) << this.bitCount;
      this.bytePos += 1;
      this.bitCount += 8;
    }
    const mask = (1 << count) - 1;
    const value = this.bitBuf & mask;
    this.bitBuf >>>= count;
    this.bitCount -= count;
    return value;
  }

  decodeSymbol(table: HuffmanTable): number | null {
    let code = 0;
    let first = 0;
    let index = 0;
    for (let len = 1; len <= MAX_CODE_BITS; len += 1) {
      const bit = this.readBits(1);
      if (bit === null) return null;
      code |= bit;
      const count = table.counts[len] ?? 0;
      if (code - count < first) {
        return table.symbols[index + (code - first)] ?? null;
      }
      index += count;
      first += count;
      first <<= 1;
      code <<= 1;
    }
    return null;
  }

  alignToByte(): void {
    const drop = this.bitCount & 7;
    this.bitBuf >>>= drop;
    this.bitCount -= drop;
  }

  readBytesAligned(count: number): Uint8Array | null {
    const out = new Uint8Array(count);
    for (let i = 0; i < count; i += 1) {
      const byte = this.readBits(8);
      if (byte === null) return null;
      out[i] = byte;
    }
    return out;
  }

  remainingBytes(): number {
    return this.data.length - this.bytePos + (this.bitCount >> 3);
  }
}

function adler32(bytes: Uint8Array): number {
  let a = 1;
  let b = 0;
  for (let i = 0; i < bytes.length; i += 1) {
    a = (a + (bytes[i] ?? 0)) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

/** Decompresses a zlib (RFC 1950) stream strictly expecting `expectedLength` output bytes. */
function inflateZlib(zlib: Uint8Array, expectedLength: number): Uint8Array | null {
  if (zlib.length < 6) return null;
  const cmf = zlib[0] ?? 0;
  const flg = zlib[1] ?? 0;
  if ((cmf & 0x0f) !== 8 || cmf >> 4 > 7) return null;
  if (((cmf << 8) | flg) % 31 !== 0) return null;
  if ((flg & 0x20) !== 0) return null;

  const reader = new BitReader(zlib, 2);
  const out = new Uint8Array(expectedLength);
  let outPos = 0;

  for (;;) {
    const bfinal = reader.readBits(1);
    const btype = reader.readBits(2);
    if (bfinal === null || btype === null || btype === 3) return null;

    if (btype === 0) {
      reader.alignToByte();
      const header = reader.readBytesAligned(4);
      if (header === null) return null;
      const len = (header[0] ?? 0) | ((header[1] ?? 0) << 8);
      const nlen = (header[2] ?? 0) | ((header[3] ?? 0) << 8);
      if ((len ^ 0xffff) !== nlen) return null;
      if (outPos + len > expectedLength) return null;
      const chunk = reader.readBytesAligned(len);
      if (chunk === null) return null;
      out.set(chunk, outPos);
      outPos += len;
    } else {
      let litTable: HuffmanTable;
      let distTable: HuffmanTable;
      if (btype === 1) {
        litTable = FIXED_LIT_LEN;
        distTable = FIXED_DIST;
      } else {
        const hlitRaw = reader.readBits(5);
        const hdistRaw = reader.readBits(5);
        const hclenRaw = reader.readBits(4);
        if (hlitRaw === null || hdistRaw === null || hclenRaw === null) return null;
        const hlit = hlitRaw + 257;
        const hdist = hdistRaw + 1;
        const hclen = hclenRaw + 4;
        if (hlit > 286 || hdist > 30) return null;

        const codeLenLengths = Array.from({ length: 19 }, () => 0);
        for (let i = 0; i < hclen; i += 1) {
          const val = reader.readBits(3);
          if (val === null) return null;
          const slot = CODE_LENGTH_ORDER[i];
          if (slot !== undefined) codeLenLengths[slot] = val;
        }
        const codeLenTable = buildHuffman(codeLenLengths);
        if (codeLenTable === null) return null;

        const lengths = Array.from({ length: hlit + hdist }, () => 0);
        let idx = 0;
        while (idx < lengths.length) {
          const sym = reader.decodeSymbol(codeLenTable);
          if (sym === null) return null;
          if (sym < 16) {
            lengths[idx] = sym;
            idx += 1;
          } else if (sym === 16) {
            const extra = reader.readBits(2);
            if (extra === null || idx === 0) return null;
            const prev = lengths[idx - 1] ?? 0;
            const repeat = 3 + extra;
            if (idx + repeat > lengths.length) return null;
            for (let r = 0; r < repeat; r += 1) lengths[idx + r] = prev;
            idx += repeat;
          } else if (sym === 17) {
            const extra = reader.readBits(3);
            if (extra === null) return null;
            const repeat = 3 + extra;
            if (idx + repeat > lengths.length) return null;
            idx += repeat;
          } else if (sym === 18) {
            const extra = reader.readBits(7);
            if (extra === null) return null;
            const repeat = 11 + extra;
            if (idx + repeat > lengths.length) return null;
            idx += repeat;
          } else {
            return null;
          }
        }
        const builtLit = buildHuffman(lengths.slice(0, hlit));
        const builtDist = buildHuffman(lengths.slice(hlit), true);
        if (builtLit === null || builtDist === null) return null;
        litTable = builtLit;
        distTable = builtDist;
      }

      for (;;) {
        const sym = reader.decodeSymbol(litTable);
        if (sym === null) return null;
        if (sym < 256) {
          if (outPos >= expectedLength) return null;
          out[outPos] = sym;
          outPos += 1;
        } else if (sym === 256) {
          break;
        } else {
          const lenIdx = sym - 257;
          const baseLen = LENGTH_BASE[lenIdx];
          const extraLenBits = LENGTH_EXTRA[lenIdx];
          if (baseLen === undefined || extraLenBits === undefined) return null;
          const extraLen = extraLenBits > 0 ? reader.readBits(extraLenBits) : 0;
          if (extraLen === null) return null;
          const length = baseLen + extraLen;

          const distSym = reader.decodeSymbol(distTable);
          if (distSym === null) return null;
          const baseDist = DIST_BASE[distSym];
          const extraDistBits = DIST_EXTRA[distSym];
          if (baseDist === undefined || extraDistBits === undefined) return null;
          const extraDist = extraDistBits > 0 ? reader.readBits(extraDistBits) : 0;
          if (extraDist === null) return null;
          const dist = baseDist + extraDist;
          if (dist <= 0 || dist > outPos || outPos + length > expectedLength) return null;
          for (let i = 0; i < length; i += 1) {
            out[outPos] = out[outPos - dist] ?? 0;
            outPos += 1;
          }
        }
      }
    }

    if (bfinal === 1) break;
  }

  if (outPos !== expectedLength) return null;
  reader.alignToByte();
  if (reader.remainingBytes() !== 4) return null;
  const trailer = reader.readBytesAligned(4);
  if (trailer === null) return null;
  const expectedAdler =
    (((trailer[0] ?? 0) << 24) | ((trailer[1] ?? 0) << 16) | ((trailer[2] ?? 0) << 8) | (trailer[3] ?? 0)) >>> 0;
  return adler32(out) === expectedAdler ? out : null;
}

function scanlineLayout(
  width: number,
  height: number,
  bitsPerPixel: number,
  interlace: number,
): { totalBytes: number; filterOffsets: number[] } {
  const filterOffsets: number[] = [];
  let totalBytes = 0;
  if (interlace === 0) {
    const rowBytes = Math.ceil((width * bitsPerPixel) / 8);
    for (let y = 0; y < height; y += 1) {
      filterOffsets.push(totalBytes);
      totalBytes += 1 + rowBytes;
    }
    return { totalBytes, filterOffsets };
  }
  for (const [x0, y0, dx, dy] of ADAM7_PASSES) {
    if (width <= x0 || height <= y0) continue;
    const pw = Math.ceil((width - x0) / dx);
    const ph = Math.ceil((height - y0) / dy);
    const rowBytes = Math.ceil((pw * bitsPerPixel) / 8);
    for (let y = 0; y < ph; y += 1) {
      filterOffsets.push(totalBytes);
      totalBytes += 1 + rowBytes;
    }
  }
  return { totalBytes, filterOffsets };
}

/** Verifies that `bytes` is a complete, decodable PNG within `limits`. */
export function checkPng(bytes: Uint8Array, limits: PngLimits): PngCheckResult {
  if (bytes.length > limits.maxBytes) {
    return { ok: false, reason: `PNG is over ${limits.maxBytes} bytes.` };
  }
  if (bytes.length < PNG_SIGNATURE.length + 12) {
    return { ok: false, reason: 'PNG is truncated.' };
  }
  if (!PNG_SIGNATURE.every((byte, i) => bytes[i] === byte)) {
    return { ok: false, reason: 'Missing PNG signature.' };
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset: number = PNG_SIGNATURE.length;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  let sawIhdr = false;
  let sawPlte = false;
  let sawIdat = false;
  let idatClosed = false;
  let sawIend = false;
  const idatSlices: Uint8Array[] = [];
  let idatTotalLength = 0;

  while (offset < bytes.length) {
    if (offset + 12 > bytes.length) return { ok: false, reason: 'Truncated PNG chunk.' };
    const length = view.getUint32(offset);
    if (length > 0x7fff_ffff) return { ok: false, reason: 'Invalid PNG chunk length.' };
    const end = offset + 12 + length;
    if (end > bytes.length) return { ok: false, reason: 'Truncated PNG chunk data.' };

    const type = String.fromCharCode(
      bytes[offset + 4] ?? 0,
      bytes[offset + 5] ?? 0,
      bytes[offset + 6] ?? 0,
      bytes[offset + 7] ?? 0,
    );
    const storedCrc = view.getUint32(end - 4);
    if (crc32(bytes.subarray(offset + 4, end - 4)) !== storedCrc) {
      return { ok: false, reason: `Bad CRC in PNG ${type} chunk.` };
    }
    const data = bytes.subarray(offset + 8, offset + 8 + length);

    if (!sawIhdr) {
      if (type !== 'IHDR' || length !== 13) return { ok: false, reason: 'Missing or invalid PNG IHDR chunk.' };
      width = view.getUint32(offset + 8);
      height = view.getUint32(offset + 12);
      bitDepth = bytes[offset + 16] ?? 0;
      colorType = bytes[offset + 17] ?? 0;
      const compression = bytes[offset + 18] ?? 0;
      const filter = bytes[offset + 19] ?? 0;
      interlace = bytes[offset + 20] ?? 0;
      if (width === 0 || height === 0) return { ok: false, reason: 'PNG has zero dimension.' };
      if (width > limits.maxWidth || height > limits.maxHeight || width * height > limits.maxPixels) {
        return { ok: false, reason: 'PNG dimensions exceed limits.' };
      }
      const allowedDepths = VALID_BIT_DEPTHS[colorType];
      if (allowedDepths === undefined || !allowedDepths.includes(bitDepth)) {
        return { ok: false, reason: 'Invalid PNG color type or bit depth.' };
      }
      if (compression !== 0 || filter !== 0 || (interlace !== 0 && interlace !== 1)) {
        return { ok: false, reason: 'Unsupported PNG compression, filter, or interlace method.' };
      }
      sawIhdr = true;
    } else if (type === 'IHDR') {
      return { ok: false, reason: 'Duplicate PNG IHDR chunk.' };
    } else if (type === 'PLTE') {
      if (sawPlte || sawIdat || length === 0 || length > 768 || length % 3 !== 0) {
        return { ok: false, reason: 'Invalid PNG PLTE chunk.' };
      }
      sawPlte = true;
    } else if (type === 'IDAT') {
      if (idatClosed) return { ok: false, reason: 'Non-consecutive PNG IDAT chunks.' };
      sawIdat = true;
      idatSlices.push(data);
      idatTotalLength += data.length;
    } else if (type === 'IEND') {
      if (length !== 0) return { ok: false, reason: 'Invalid PNG IEND chunk.' };
      sawIend = true;
      offset = end;
      break;
    } else if (sawIdat) {
      idatClosed = true;
    }

    offset = end;
  }

  if (!sawIhdr || !sawIdat || !sawIend) return { ok: false, reason: 'PNG is missing required chunks.' };
  if (offset !== bytes.length) return { ok: false, reason: 'PNG has trailing bytes after IEND.' };
  if (colorType === 3 && !sawPlte) return { ok: false, reason: 'Indexed PNG is missing PLTE chunk.' };

  const channels = CHANNELS_BY_COLOR_TYPE[colorType];
  if (channels === undefined) return { ok: false, reason: 'Unsupported PNG color type.' };
  const layout = scanlineLayout(width, height, bitDepth * channels, interlace);

  let zlibStream: Uint8Array;
  if (idatSlices.length === 1) {
    zlibStream = idatSlices[0] ?? new Uint8Array(0);
  } else {
    zlibStream = new Uint8Array(idatTotalLength);
    let pos = 0;
    for (const slice of idatSlices) {
      zlibStream.set(slice, pos);
      pos += slice.length;
    }
  }

  const raw = inflateZlib(zlibStream, layout.totalBytes);
  if (raw === null) return { ok: false, reason: 'PNG image data failed to decode.' };
  for (const rowStart of layout.filterOffsets) {
    const filter = raw[rowStart] ?? 255;
    if (filter > 4) return { ok: false, reason: 'PNG scanline has invalid filter method.' };
  }
  return { ok: true, width, height };
}
