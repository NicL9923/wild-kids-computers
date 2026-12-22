/**
 * A QR code (ISO/IEC 18004) for a short address: byte mode, error correction level M, versions 1
 * to 6, which hold up to 106 bytes. The app draws its own, so it needs no library and no image
 * made elsewhere.
 */

/** Error correction level M per version: data codewords, blocks, and check codewords per block. */
const VERSIONS = [
  { data: 16, blocks: 1, check: 10 },
  { data: 28, blocks: 1, check: 16 },
  { data: 44, blocks: 1, check: 26 },
  { data: 64, blocks: 2, check: 18 },
  { data: 86, blocks: 2, check: 24 },
  { data: 108, blocks: 4, check: 16 },
] as const;

/** `true` is a dark module. Rows of columns, without the quiet zone around the symbol. */
export type QrMatrix = ReadonlyArray<ReadonlyArray<boolean>>;

/** Multiplication in GF(256) with the QR polynomial, x^8 + x^4 + x^3 + x^2 + 1. */
function multiply(a: number, b: number): number {
  let product = 0;
  for (let bit = 7; bit >= 0; bit -= 1) {
    product = (product << 1) ^ ((product >>> 7) * 0x11d);
    product ^= ((b >>> bit) & 1) * a;
  }
  return product;
}

/** The Reed-Solomon check codewords of one block: the remainder of dividing by the generator. */
function checkCodewords(data: readonly number[], count: number): number[] {
  // The generator is the product of (x - 2^i) for i below count, highest power first, without its 1.
  const generator = Array.from({ length: count }, () => 0);
  generator[count - 1] = 1;
  let root = 1;
  for (let i = 0; i < count; i += 1) {
    for (let j = 0; j < count; j += 1) {
      generator[j] = multiply(generator[j] ?? 0, root) ^ (generator[j + 1] ?? 0);
    }
    root = multiply(root, 2);
  }
  const remainder = Array.from({ length: count }, () => 0);
  for (const byte of data) {
    const factor = byte ^ (remainder.shift() ?? 0);
    remainder.push(0);
    for (let j = 0; j < count; j += 1) remainder[j] = (remainder[j] ?? 0) ^ multiply(generator[j] ?? 0, factor);
  }
  return remainder;
}

/** The data codewords: mode, length, bytes, terminator, and padding. */
function dataCodewords(bytes: Uint8Array, capacity: number): number[] {
  const bits: number[] = [];
  const push = (value: number, length: number) => {
    for (let bit = length - 1; bit >= 0; bit -= 1) bits.push((value >>> bit) & 1);
  };
  push(0b0100, 4);
  push(bytes.length, 8);
  for (const byte of bytes) push(byte, 8);
  push(0, Math.min(4, capacity * 8 - bits.length));
  push(0, (8 - (bits.length % 8)) % 8);
  const words: number[] = [];
  for (let start = 0; start < bits.length; start += 8) {
    words.push(bits.slice(start, start + 8).reduce((word, bit) => (word << 1) | bit, 0));
  }
  for (let pad = 0; words.length < capacity; pad += 1) words.push(pad % 2 === 0 ? 0xec : 0x11);
  return words;
}

/** Every codeword in the order the symbol holds them: blocks interleaved, data then check. */
function interleaved(bytes: Uint8Array, version: (typeof VERSIONS)[number]): number[] {
  const words = dataCodewords(bytes, version.data);
  const length = version.data / version.blocks;
  const blocks = Array.from({ length: version.blocks }, (_, i) => words.slice(i * length, (i + 1) * length));
  const checks = blocks.map((block) => checkCodewords(block, version.check));
  const out: number[] = [];
  for (const [parts, size] of [
    [blocks, length],
    [checks, version.check],
  ] as const) {
    for (let i = 0; i < size; i += 1) for (const part of parts) out.push(part[i] ?? 0);
  }
  return out;
}

/** The eight data masks: whether to flip the module at a column and row. */
const MASKS: ReadonlyArray<(x: number, y: number) => boolean> = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

interface Symbol {
  readonly size: number;
  readonly dark: boolean[][];
  /** Modules of the fixed patterns and format bits, which carry no data and take no mask. */
  readonly reserved: boolean[][];
}

function set(symbol: Symbol, x: number, y: number, dark: boolean): void {
  const row = symbol.dark[y];
  const fixed = symbol.reserved[y];
  if (row === undefined || fixed === undefined || x < 0 || x >= symbol.size) return;
  row[x] = dark;
  fixed[x] = true;
}

/** A square ring pattern centered on a module: dark where `dark` says for its distance. */
function square(symbol: Symbol, cx: number, cy: number, reach: number, dark: (distance: number) => boolean): void {
  for (let dy = -reach; dy <= reach; dy += 1) {
    for (let dx = -reach; dx <= reach; dx += 1) {
      set(symbol, cx + dx, cy + dy, dark(Math.max(Math.abs(dx), Math.abs(dy))));
    }
  }
}

/** The 15 format bits for level M and a mask, written in both of their places. */
function drawFormat(symbol: Symbol, mask: number): void {
  const data = mask; // Level M is 00 in the two bits above the mask.
  let check = data;
  for (let i = 0; i < 10; i += 1) check = (check << 1) ^ ((check >>> 9) * 0x537);
  const bits = ((data << 10) | check) ^ 0x5412;
  const bit = (i: number) => ((bits >>> i) & 1) === 1;
  const { size } = symbol;
  for (let i = 0; i <= 5; i += 1) set(symbol, 8, i, bit(i));
  set(symbol, 8, 7, bit(6));
  set(symbol, 8, 8, bit(7));
  set(symbol, 7, 8, bit(8));
  for (let i = 9; i < 15; i += 1) set(symbol, 14 - i, 8, bit(i));
  for (let i = 0; i < 8; i += 1) set(symbol, size - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i += 1) set(symbol, 8, size - 15 + i, bit(i));
  set(symbol, 8, size - 8, true);
}

function emptySymbol(version: number): Symbol {
  const size = 17 + 4 * version;
  const grid = () => Array.from({ length: size }, () => Array.from({ length: size }, () => false));
  const symbol: Symbol = { size, dark: grid(), reserved: grid() };
  for (let i = 0; i < size; i += 1) {
    set(symbol, 6, i, i % 2 === 0);
    set(symbol, i, 6, i % 2 === 0);
  }
  // The three finders with their light separators.
  for (const [x, y] of [
    [3, 3],
    [size - 4, 3],
    [3, size - 4],
  ] as const) {
    square(symbol, x, y, 4, (distance) => distance !== 2 && distance !== 4);
  }
  if (version > 1) square(symbol, size - 7, size - 7, 2, (distance) => distance !== 1);
  drawFormat(symbol, 0);
  return symbol;
}

/** Fills the free modules in the zigzag order: two columns at a time, from the right. */
function drawData(symbol: Symbol, words: readonly number[]): void {
  const { size, dark, reserved } = symbol;
  let index = 0;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    // Column 6 is the vertical timing pattern.
    if (right === 6) right = 5;
    for (let step = 0; step < size; step += 1) {
      const y = upward ? size - 1 - step : step;
      for (const x of [right, right - 1]) {
        const row = dark[y];
        if (row === undefined || reserved[y]?.[x] !== false) continue;
        row[x] = (((words[index >>> 3] ?? 0) >>> (7 - (index % 8))) & 1) === 1;
        index += 1;
      }
    }
    upward = !upward;
  }
}

function masked(symbol: Symbol, mask: number): boolean[][] {
  const flip = MASKS[mask] ?? (() => false);
  const copy: Symbol = { ...symbol, dark: symbol.dark.map((row) => [...row]) };
  drawFormat(copy, mask);
  return copy.dark.map((row, y) => row.map((dark, x) => (symbol.reserved[y]?.[x] ? dark : dark !== flip(x, y))));
}

/** How hard a masked symbol is to scan, by the four rules of the standard. Lower is better. */
function penalty(dark: readonly boolean[][]): number {
  const size = dark.length;
  const columns = dark.map((_, x) => dark.map((row) => row[x] ?? false));
  let score = 0;
  for (const line of [...dark, ...columns]) {
    let run = 0;
    for (let i = 0; i < size; i += 1) {
      run = i > 0 && line[i] === line[i - 1] ? run + 1 : 1;
      if (run === 5) score += 3;
      else if (run > 5) score += 1;
    }
    const text = line.map((module) => (module ? '1' : '0')).join('');
    for (const finder of ['10111010000', '00001011101']) {
      for (let at = text.indexOf(finder); at >= 0; at = text.indexOf(finder, at + 1)) score += 40;
    }
  }
  let darkCount = 0;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const module = dark[y]?.[x];
      if (module) darkCount += 1;
      if (
        x + 1 < size &&
        y + 1 < size &&
        [dark[y]?.[x + 1], dark[y + 1]?.[x], dark[y + 1]?.[x + 1]].every((other) => other === module)
      ) {
        score += 3;
      }
    }
  }
  return score + Math.floor(Math.abs((darkCount * 100) / (size * size) - 50) / 5) * 10;
}

/** The QR code of `text` as UTF-8. Throws past 106 bytes. */
export function qrCode(text: string): QrMatrix {
  const bytes = new TextEncoder().encode(text);
  // Mode and length take 12 bits, so a version holds its data codewords less two bytes.
  const index = VERSIONS.findIndex((version) => bytes.length <= version.data - 2);
  const version = VERSIONS[index];
  if (version === undefined) throw new RangeError('The text is too long for this QR code.');
  const symbol = emptySymbol(index + 1);
  drawData(symbol, interleaved(bytes, version));
  const choices = MASKS.map((_, mask) => masked(symbol, mask));
  const scores = choices.map(penalty);
  return choices[scores.indexOf(Math.min(...scores))] ?? symbol.dark;
}
