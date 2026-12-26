/**
 * A small ZIP writer and reader for backups and the browser's picture downloads. Entries are
 * stored, never compressed: PNGs are already compressed, and a reader with no decompressor has no
 * zip bombs. The reader accepts only what the writer writes, so anything else, such as a file
 * another tool repacked, is refused instead of guessed at.
 */

export interface ZipEntry {
  readonly name: string;
  readonly bytes: Uint8Array;
}

/** The most entries a ZIP holds without the ZIP64 extension. */
export const MAX_ZIP_ENTRIES = 65_534;

const LOCAL_HEADER = 0x04034b50;
const CENTRAL_HEADER = 0x02014b50;
const END_OF_DIRECTORY = 0x06054b50;
const LOCAL_SIZE = 30;
const CENTRAL_SIZE = 46;
const END_SIZE = 22;
/** ZIP format 2.0, the lowest every tool reads. */
const ZIP_VERSION = 20;

/** What a ZIP takes besides its entries. */
export const ZIP_END_BYTES = END_SIZE;

/** What one entry takes in a ZIP, with its two headers and both copies of its ASCII name. */
export function zipEntryBytes(nameLength: number, byteLength: number): number {
  return LOCAL_SIZE + CENTRAL_SIZE + 2 * nameLength + byteLength;
}

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});

/** Computes the IEEE 802.3 CRC-32 checksum used by ZIP entries and PNG chunks. */
export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let index = 0; index < bytes.length; index += 1) {
    // Both indexes are in range: the loop bound and the 0xff mask see to it.
    crc = (CRC_TABLE[(crc ^ (bytes[index] ?? 0)) & 0xff] ?? 0) ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** The DOS date and time ZIP records, in local time, clamped to the years it can hold. */
function dosStamp(time: number): { date: number; time: number } {
  const at = new Date(time);
  const year = Math.min(Math.max(at.getFullYear(), 1980), 2107);
  return {
    date: ((year - 1980) << 9) | ((at.getMonth() + 1) << 5) | at.getDate(),
    time: (at.getHours() << 11) | (at.getMinutes() << 5) | (at.getSeconds() >> 1),
  };
}

/** Packs the entries into one ZIP, dated `time`. Entry names are ASCII. */
export function writeZip(entries: readonly ZipEntry[], time: number): Uint8Array {
  if (entries.length > MAX_ZIP_ENTRIES) throw new RangeError(`A ZIP holds at most ${MAX_ZIP_ENTRIES} entries.`);
  const encoder = new TextEncoder();
  const named = entries.map((entry) => ({ name: encoder.encode(entry.name), bytes: entry.bytes }));
  const total = named.reduce((sum, entry) => sum + zipEntryBytes(entry.name.length, entry.bytes.length), END_SIZE);
  const zip = new Uint8Array(total);
  const view = new DataView(zip.buffer);
  const u16 = (at: number, value: number) => view.setUint16(at, value, true);
  const u32 = (at: number, value: number) => view.setUint32(at, value, true);
  const stamp = dosStamp(time);
  let at = 0;
  const placed = named.map((entry) => {
    const offset = at;
    const crc = crc32(entry.bytes);
    u32(at, LOCAL_HEADER);
    u16(at + 4, ZIP_VERSION);
    u16(at + 10, stamp.time);
    u16(at + 12, stamp.date);
    u32(at + 14, crc);
    u32(at + 18, entry.bytes.length);
    u32(at + 22, entry.bytes.length);
    u16(at + 26, entry.name.length);
    zip.set(entry.name, at + LOCAL_SIZE);
    zip.set(entry.bytes, at + LOCAL_SIZE + entry.name.length);
    at += LOCAL_SIZE + entry.name.length + entry.bytes.length;
    return { ...entry, offset, crc };
  });
  const directory = at;
  for (const entry of placed) {
    u32(at, CENTRAL_HEADER);
    u16(at + 4, ZIP_VERSION);
    u16(at + 6, ZIP_VERSION);
    u16(at + 12, stamp.time);
    u16(at + 14, stamp.date);
    u32(at + 16, entry.crc);
    u32(at + 20, entry.bytes.length);
    u32(at + 24, entry.bytes.length);
    u16(at + 28, entry.name.length);
    u32(at + 42, entry.offset);
    zip.set(entry.name, at + CENTRAL_SIZE);
    at += CENTRAL_SIZE + entry.name.length;
  }
  u32(at, END_OF_DIRECTORY);
  u16(at + 8, placed.length);
  u16(at + 10, placed.length);
  u32(at + 12, at - directory);
  u32(at + 16, directory);
  return zip;
}

/**
 * Reads a ZIP that writeZip wrote. Entries come back by name, as views into `zip`. Returns null
 * for anything else: compression, encryption, overlapping or out-of-range entries, gaps, repeated
 * names, or bytes that fail their checksum.
 */
export function readZip(zip: Uint8Array): Map<string, Uint8Array> | null {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const u16 = (at: number) => view.getUint16(at, true);
  const u32 = (at: number) => view.getUint32(at, true);
  const end = zip.length - END_SIZE;
  if (end < 0 || u32(end) !== END_OF_DIRECTORY || u16(end + 20) !== 0) return null;
  const count = u16(end + 10);
  const directory = u32(end + 16);
  if (count > MAX_ZIP_ENTRIES || u16(end + 8) !== count || directory + u32(end + 12) !== end) return null;

  const decoder = new TextDecoder();
  const entries = new Map<string, Uint8Array>();
  let at = directory;
  /** Where the next entry's local header must start, so entries never overlap or hide bytes. */
  let next = 0;
  for (let index = 0; index < count; index += 1) {
    if (at + CENTRAL_SIZE > end || u32(at) !== CENTRAL_HEADER) return null;
    const size = u32(at + 24);
    const nameLength = u16(at + 28);
    const stored = u16(at + 8) === 0 && u16(at + 10) === 0 && u32(at + 20) === size;
    const plain = u16(at + 30) === 0 && u16(at + 32) === 0 && u32(at + 42) === next;
    const data = next + LOCAL_SIZE + nameLength;
    if (!stored || !plain || at + CENTRAL_SIZE + nameLength > end || data + size > directory) return null;
    if (u32(next) !== LOCAL_HEADER || u16(next + 8) !== 0 || u16(next + 26) !== nameLength || u16(next + 28) !== 0) {
      return null;
    }
    const name = decoder.decode(zip.subarray(at + CENTRAL_SIZE, at + CENTRAL_SIZE + nameLength));
    if (decoder.decode(zip.subarray(next + LOCAL_SIZE, data)) !== name || entries.has(name)) return null;
    const bytes = zip.subarray(data, data + size);
    if (crc32(bytes) !== u32(at + 16)) return null;
    entries.set(name, bytes);
    next = data + size;
    at += CENTRAL_SIZE + nameLength;
  }
  return at === end && next === directory ? entries : null;
}
