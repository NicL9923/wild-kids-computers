import { MAX_PICTURE_BYTES, MAX_THUMBNAIL_BYTES } from '../platform/limits.ts';
import { crc32 } from './zip.ts';

/**
 * Streaming PNG structure and decode verifier backed by the platform `DecompressionStream('deflate')`.
 * Checks signature, chunk lengths, ASCII type bytes, critical chunk rules, CRCs, IHDR geometry and
 * color format, consecutive IDATs, bounded zlib decompression with trailing-data rejection,
 * scanline filter bytes, and IEND termination without buffering the full decompressed image or
 * retaining views for empty IDAT chunks.
 */

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

const MAX_PICTURE_DIMENSION = 4096;
const MAX_PICTURE_PIXELS = 8_000_000;
const MAX_THUMBNAIL_DIMENSION = 1024;
const MAX_THUMBNAIL_PIXELS = 1_000_000;
const STREAM_CHUNK_BYTES = 64 * 1024;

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

interface ScanlinePass {
  readonly rowStride: number;
  readonly rows: number;
}

function buildScanlinePasses(
  width: number,
  height: number,
  bitsPerPixel: number,
  interlace: number,
): { passes: ScanlinePass[]; totalBytes: number } {
  const passes: ScanlinePass[] = [];
  let totalBytes = 0;
  if (interlace === 0) {
    const rowStride = 1 + Math.ceil((width * bitsPerPixel) / 8);
    passes.push({ rowStride, rows: height });
    totalBytes = height * rowStride;
    return { passes, totalBytes };
  }
  for (const [x0, y0, dx, dy] of ADAM7_PASSES) {
    if (width <= x0 || height <= y0) continue;
    const pw = Math.ceil((width - x0) / dx);
    const ph = Math.ceil((height - y0) / dy);
    const rowStride = 1 + Math.ceil((pw * bitsPerPixel) / 8);
    passes.push({ rowStride, rows: ph });
    totalBytes += ph * rowStride;
  }
  return { passes, totalBytes };
}

function isAsciiLetter(byte: number): boolean {
  return (byte >= 65 && byte <= 90) || (byte >= 97 && byte <= 122);
}

/** Streams only non-empty IDAT payload bytes across `[firstIdatOffset, lastIdatEnd)`. */
function createIdatStream(
  bytes: Uint8Array,
  firstIdatOffset: number,
  lastIdatEnd: number,
): ReadableStream<Uint8Array<ArrayBuffer>> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let chunkOffset = firstIdatOffset;
  let dataPos = 0;
  let dataEnd = 0;

  return new ReadableStream<Uint8Array<ArrayBuffer>>({
    pull(controller) {
      let buffered: Uint8Array<ArrayBuffer> | null = null;
      let bufferedLen = 0;

      const flushBuffered = (): void => {
        if (buffered !== null && bufferedLen > 0) {
          controller.enqueue(buffered.subarray(0, bufferedLen));
          buffered = null;
          bufferedLen = 0;
        }
      };

      while (bufferedLen < STREAM_CHUNK_BYTES) {
        if (dataPos >= dataEnd) {
          if (chunkOffset >= lastIdatEnd) {
            flushBuffered();
            controller.close();
            return;
          }
          const length = view.getUint32(chunkOffset);
          dataPos = chunkOffset + 8;
          dataEnd = dataPos + length;
          chunkOffset = dataEnd + 4;
          if (length === 0) continue;
        }

        const available = dataEnd - dataPos;
        if (bufferedLen === 0 && available >= STREAM_CHUNK_BYTES) {
          controller.enqueue(bytes.slice(dataPos, dataPos + STREAM_CHUNK_BYTES));
          dataPos += STREAM_CHUNK_BYTES;
          return;
        }

        const take = Math.min(available, STREAM_CHUNK_BYTES - bufferedLen);
        if (buffered === null) buffered = new Uint8Array(Math.min(STREAM_CHUNK_BYTES, Math.max(take, 256)));
        if (bufferedLen + take > buffered.length) {
          const grown = new Uint8Array(STREAM_CHUNK_BYTES);
          grown.set(buffered.subarray(0, bufferedLen));
          buffered = grown;
        }
        buffered.set(bytes.subarray(dataPos, dataPos + take), bufferedLen);
        bufferedLen += take;
        dataPos += take;
      }

      flushBuffered();
    },
  });
}

/** Verifies scanline filter bytes and exact output length as decompressed chunks arrive. */
function createFilterChecker(passes: readonly ScanlinePass[], totalBytes: number) {
  let seen = 0;
  let passIndex = 0;
  let rowInPass = 0;
  let offsetInRow = 0;

  return {
    push(chunk: Uint8Array): string | null {
      if (seen + chunk.length > totalBytes) return 'PNG image data exceeds expected size.';
      let pos = 0;
      while (pos < chunk.length) {
        const pass = passes[passIndex];
        if (pass === undefined) return 'PNG image data exceeds expected size.';
        if (offsetInRow === 0) {
          const filter = chunk[pos] ?? 255;
          if (filter > 4) return 'PNG scanline has invalid filter method.';
        }
        const remainingInRow = pass.rowStride - offsetInRow;
        const remainingInChunk = chunk.length - pos;
        if (remainingInChunk < remainingInRow) {
          offsetInRow += remainingInChunk;
          pos = chunk.length;
        } else {
          pos += remainingInRow;
          offsetInRow = 0;
          rowInPass += 1;
          if (rowInPass >= pass.rows) {
            passIndex += 1;
            rowInPass = 0;
          }
        }
      }
      seen += chunk.length;
      return null;
    },
    complete(): boolean {
      return seen === totalBytes;
    },
  };
}

/** Verifies asynchronously that `bytes` is a complete, decodable PNG within `limits`. */
export async function checkPng(bytes: Uint8Array, limits: PngLimits): Promise<PngCheckResult> {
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
  let firstIdatOffset = 0;
  let lastIdatEnd = 0;
  let idatTotalBytes = 0;

  while (offset < bytes.length) {
    if (offset + 12 > bytes.length) return { ok: false, reason: 'Truncated PNG chunk.' };
    const length = view.getUint32(offset);
    if (length > 0x7fff_ffff) return { ok: false, reason: 'Invalid PNG chunk length.' };
    const end = offset + 12 + length;
    if (end > bytes.length) return { ok: false, reason: 'Truncated PNG chunk data.' };

    const b0 = bytes[offset + 4] ?? 0;
    const b1 = bytes[offset + 5] ?? 0;
    const b2 = bytes[offset + 6] ?? 0;
    const b3 = bytes[offset + 7] ?? 0;
    if (!isAsciiLetter(b0) || !isAsciiLetter(b1) || !isAsciiLetter(b2) || !isAsciiLetter(b3)) {
      return { ok: false, reason: 'Invalid PNG chunk type.' };
    }
    const type = String.fromCharCode(b0, b1, b2, b3);
    const storedCrc = view.getUint32(end - 4);
    if (crc32(bytes.subarray(offset + 4, end - 4)) !== storedCrc) {
      return { ok: false, reason: `Bad CRC in PNG ${type} chunk.` };
    }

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
      if (!sawIdat) firstIdatOffset = offset;
      sawIdat = true;
      lastIdatEnd = end;
      idatTotalBytes += length;
    } else if (type === 'IEND') {
      if (length !== 0) return { ok: false, reason: 'Invalid PNG IEND chunk.' };
      sawIend = true;
      offset = end;
      break;
    } else {
      // Bit 5 of the first byte is 0 for critical chunks. The only valid critical chunks are handled above.
      if ((b0 & 0x20) === 0) return { ok: false, reason: `Unknown critical PNG chunk ${type}.` };
      if (sawIdat) idatClosed = true;
    }

    offset = end;
  }

  if (!sawIhdr || !sawIdat || !sawIend) return { ok: false, reason: 'PNG is missing required chunks.' };
  if (offset !== bytes.length) return { ok: false, reason: 'PNG has trailing bytes after IEND.' };
  if (colorType === 3 && !sawPlte) return { ok: false, reason: 'Indexed PNG is missing PLTE chunk.' };
  if (idatTotalBytes === 0) return { ok: false, reason: 'PNG image data is empty.' };

  const channels = CHANNELS_BY_COLOR_TYPE[colorType];
  if (channels === undefined) return { ok: false, reason: 'Unsupported PNG color type.' };
  const { passes, totalBytes } = buildScanlinePasses(width, height, bitDepth * channels, interlace);
  const checker = createFilterChecker(passes, totalBytes);

  const source = createIdatStream(bytes, firstIdatOffset, lastIdatEnd);
  const readable = source.pipeThrough(new DecompressionStream('deflate'));
  const reader = readable.getReader();

  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      const problem = checker.push(value);
      if (problem !== null) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, reason: problem };
      }
    }
  } catch {
    await reader.cancel().catch(() => undefined);
    return { ok: false, reason: 'PNG image data failed to decode.' };
  } finally {
    reader.releaseLock();
  }

  if (!checker.complete()) return { ok: false, reason: 'PNG image data is incomplete.' };
  return { ok: true, width, height };
}
