import { Path } from './path.ts';

/**
 * Glyph tables for the text tool.
 *
 * tools/buildGlyphTables.ts reads a font file and writes one table per face to
 * assets/paint-fonts/<face>.glyphs.json. The engine fills the outlines with its own path filler,
 * so the app ships no font parser and the text looks the same on every machine.
 *
 * Outlines are in font units with y pointing up. Each glyph's `d` uses M, L, Q, C, and Z with
 * absolute coordinates, like SVG path data.
 */

export const GLYPH_TABLE_FORMAT = 1;

interface Glyph {
  readonly advance: number;
  readonly d: string;
}

export interface GlyphTable {
  readonly format: typeof GLYPH_TABLE_FORMAT;
  readonly family: string;
  readonly unitsPerEm: number;
  readonly ascender: number;
  readonly descender: number;
  readonly capHeight: number;
  readonly glyphs: Readonly<Record<string, Glyph>>;
  /** Extra advance in font units for a pair of characters, keyed by the two characters. */
  readonly kerning: Readonly<Record<string, number>>;
}

type Command =
  | { op: 'M' | 'L'; x: number; y: number }
  | { op: 'Q'; values: number[] }
  | { op: 'C'; values: number[] }
  | { op: 'Z' };

const ARGUMENT_COUNT = { M: 2, L: 2, Q: 4, C: 6, Z: 0 } as const;

/** Parses glyph path data. Throws on anything outside the small grammar the build tool writes. */
export function parseGlyphPath(d: string): Command[] {
  const tokens = d.match(/[MLQCZ]|-?\d+(?:\.\d+)?|\S/g) ?? [];
  const commands: Command[] = [];
  let i = 0;
  while (i < tokens.length) {
    const op = tokens[i];
    if (op !== 'M' && op !== 'L' && op !== 'Q' && op !== 'C' && op !== 'Z') {
      throw new SyntaxError(`Glyph path has "${String(op)}" where a command letter belongs.`);
    }
    const count = ARGUMENT_COUNT[op];
    const values: number[] = [];
    for (let k = 1; k <= count; k++) {
      const token = tokens[i + k];
      const value = token === undefined ? Number.NaN : Number(token);
      if (!Number.isFinite(value)) throw new SyntaxError(`Glyph path command ${op} needs ${count} numbers.`);
      values.push(value);
    }
    i += count + 1;
    if (op === 'Z') commands.push({ op });
    else if (op === 'M' || op === 'L') commands.push({ op, x: values[0] ?? 0, y: values[1] ?? 0 });
    else commands.push({ op, values });
  }
  return commands;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finite(source: Record<string, unknown>, key: string): number {
  const value = source[key];
  if (typeof value !== 'number' || !Number.isFinite(value))
    throw new TypeError(`Glyph table field "${key}" must be a number.`);
  return value;
}

const tableCommands = new WeakMap<GlyphTable, Map<string, readonly Command[]>>();

function commandsFor(table: GlyphTable, key: string, d: string): readonly Command[] {
  let cache = tableCommands.get(table);
  if (cache === undefined) {
    cache = new Map();
    tableCommands.set(table, cache);
  }
  let commands = cache.get(key);
  if (commands === undefined) {
    commands = parseGlyphPath(d);
    cache.set(key, commands);
  }
  return commands;
}

/** Checks a parsed JSON value and returns it as a glyph table. Throws with the reason on bad input. */
export function parseGlyphTable(value: unknown): GlyphTable {
  if (!isRecord(value)) throw new TypeError('A glyph table must be an object.');
  if (value.format !== GLYPH_TABLE_FORMAT) {
    throw new TypeError(`Glyph table format must be ${GLYPH_TABLE_FORMAT}, got ${String(value.format)}.`);
  }
  if (typeof value.family !== 'string' || value.family === '')
    throw new TypeError('Glyph table field "family" must be a name.');
  const unitsPerEm = finite(value, 'unitsPerEm');
  if (unitsPerEm <= 0) throw new TypeError('Glyph table field "unitsPerEm" must be positive.');
  const capHeight = finite(value, 'capHeight');
  if (capHeight <= 0) throw new TypeError('Glyph table field "capHeight" must be positive.');
  const ascender = finite(value, 'ascender');
  const descender = finite(value, 'descender');
  if (!isRecord(value.glyphs)) throw new TypeError('Glyph table field "glyphs" must be an object.');
  const glyphs: Record<string, Glyph> = {};
  const cache = new Map<string, readonly Command[]>();
  for (const [character, glyph] of Object.entries(value.glyphs)) {
    if (!/^.$/su.test(character)) throw new TypeError(`Glyph key "${character}" must be one character.`);
    if (!isRecord(glyph) || typeof glyph.d !== 'string') throw new TypeError(`Glyph "${character}" needs path data.`);
    const advance = finite(glyph, 'advance');
    cache.set(character, parseGlyphPath(glyph.d));
    glyphs[character] = { advance, d: glyph.d };
  }
  if (!isRecord(value.kerning)) throw new TypeError('Glyph table field "kerning" must be an object.');
  const kerning: Record<string, number> = {};
  for (const [pair, amount] of Object.entries(value.kerning)) {
    if (!/^.{2}$/su.test(pair) || typeof amount !== 'number' || !Number.isFinite(amount)) {
      throw new TypeError(`Kerning entry "${pair}" must pair two characters with a number.`);
    }
    kerning[pair] = amount;
  }
  const table: GlyphTable = {
    format: GLYPH_TABLE_FORMAT,
    family: value.family,
    unitsPerEm,
    ascender,
    descender,
    capHeight,
    glyphs,
    kerning,
  };
  tableCommands.set(table, cache);
  return table;
}

/** The character drawn in place of one the table lacks. */
const REPLACEMENT = '?';

/** How wide a line draws, in pixels. */
function lineWidth(table: GlyphTable, line: string, size: number): number {
  let width = 0;
  let previous = '';
  for (const character of line) {
    const glyph = table.glyphs[character] ?? table.glyphs[REPLACEMENT];
    if (glyph === undefined) continue;
    width += (table.kerning[previous + character] ?? 0) + glyph.advance;
    previous = character;
  }
  return (width * size) / table.capHeight;
}

/** Breaks text into lines no wider than `width`, between words where it can. */
function wrap(table: GlyphTable, text: string, size: number, width: number): string[] {
  const fits = (line: string): boolean => lineWidth(table, line, size) <= width;
  return text.split('\n').flatMap((paragraph) => {
    const lines: string[] = [];
    let line = '';
    for (const word of paragraph.split(' ')) {
      const joined = line === '' ? word : `${line} ${word}`;
      if (fits(joined)) {
        line = joined;
        continue;
      }
      if (line !== '') lines.push(line);
      line = '';
      // A word wider than the paper breaks wherever it has to.
      for (const character of word) {
        if (line !== '' && !fits(line + character)) {
          lines.push(line);
          line = '';
        }
        line += character;
      }
    }
    lines.push(line);
    return lines;
  });
}

/** Where and how large text goes: lines already broken, and the top left of its first capitals. */
interface FittedText {
  readonly text: string;
  readonly size: number;
  readonly x: number;
  readonly y: number;
}

/** Room kept between letters and the paper's edge for accents, as a share of the cap height. */
const TEXT_MARGIN = 0.3;
/** How far tails such as g and y hang below the line, as a share of the cap height. */
const TAIL = 0.35;
/** The smallest cap height fitting will go down to, in pixels. */
const SMALLEST_TEXT = 8;

/**
 * Fits text on a paper of the given size. Lines wrap at the right edge. Text started too near an
 * edge moves in, and text too long for the paper at this size gets smaller, so every letter the
 * child typed shows.
 */
export function fitText(
  table: GlyphTable,
  text: string,
  size: number,
  x: number,
  y: number,
  width: number,
  height: number,
): FittedText {
  for (let fitted = size; ; fitted = Math.max(SMALLEST_TEXT, fitted * 0.9)) {
    const margin = fitted * TEXT_MARGIN;
    const room = width - 2 * margin;
    // Lines run from where the child pressed. Too near the right edge, they start farther left
    // instead of squeezing into a narrow column.
    const longest = Math.max(...text.split('\n').map((line) => lineWidth(table, line, fitted)));
    const atLeast = Math.min(longest, room / 2);
    const left = Math.max(margin, Math.min(x, width - margin - atLeast));
    const lines = wrap(table, text, fitted, width - margin - left);
    const lineHeight = ((table.ascender - table.descender) * fitted) / table.capHeight;
    // From the top of the first capitals to the tails under the last line.
    const tall = fitted * (1 + TAIL) + (lines.length - 1) * lineHeight;
    if (tall > height - 2 * margin && fitted > SMALLEST_TEXT) continue;
    const top = Math.max(margin, Math.min(y, height - margin - tall));
    return { text: lines.join('\n'), size: fitted, x: left, y: top };
  }
}

export interface CaretPosition {
  readonly x: number;
  /** Vertical middle of the line's capital letters, matching the text tool's click point. */
  readonly y: number;
  readonly height: number;
}

/**
 * Where the typing caret sits in document pixels for `index` characters into `text`, using the
 * same fit and wrap rules as `textPath`.
 */
export function caretPosition(
  table: GlyphTable,
  text: string,
  size: number,
  x: number,
  y: number,
  width: number,
  height: number,
  index: number = text.length,
): CaretPosition {
  const fit = fitText(table, text, size, x, y - size / 2, width, height);
  const clamped = Math.max(0, Math.min(text.length, index));
  const lines = fit.text.split('\n');
  let consumed = 0;
  let row = 0;
  let col = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const lineEnd = consumed + line.length;
    if (clamped <= lineEnd) {
      row = i;
      col = Math.max(0, clamped - consumed);
      break;
    }
    row = i;
    col = line.length;
    consumed = lineEnd;
    const nextChar = text[consumed];
    if (i < lines.length - 1 && (nextChar === ' ' || nextChar === '\n')) consumed += 1;
  }
  const lineHeight = ((table.ascender - table.descender) * fit.size) / table.capHeight;
  const activeLine = lines[row] ?? '';
  return {
    x: fit.x + lineWidth(table, activeLine.slice(0, col), fit.size),
    y: fit.y + row * lineHeight + fit.size / 2,
    height: fit.size,
  };
}

/**
 * Lays out text and returns its outlines as one path. (x, y) is the top left of the first
 * line's capital letters. size is the cap height in pixels. Lines break at "\n".
 */
export function textPath(table: GlyphTable, text: string, size: number, x: number, y: number): Path {
  const scale = size / table.capHeight;
  const lineHeight = (table.ascender - table.descender) * scale;
  const path = new Path(0.15);
  let baseline = y + table.capHeight * scale;
  for (const line of text.split('\n')) {
    let penX = x;
    let previous = '';
    for (const character of line) {
      const key = table.glyphs[character] !== undefined ? character : REPLACEMENT;
      const glyph = table.glyphs[key];
      if (glyph === undefined) continue;
      penX += (table.kerning[previous + character] ?? 0) * scale;
      addGlyph(path, commandsFor(table, key, glyph.d), penX, baseline, scale);
      penX += glyph.advance * scale;
      previous = character;
    }
    baseline += lineHeight;
  }
  return path;
}

function addGlyph(path: Path, commands: readonly Command[], originX: number, baseline: number, scale: number): void {
  const px = (u: number): number => originX + u * scale;
  const py = (v: number): number => baseline - v * scale;
  for (const command of commands) {
    switch (command.op) {
      case 'M':
        path.moveTo(px(command.x), py(command.y));
        break;
      case 'L':
        path.lineTo(px(command.x), py(command.y));
        break;
      case 'Q': {
        const [cx = 0, cy = 0, ex = 0, ey = 0] = command.values;
        path.quadTo(px(cx), py(cy), px(ex), py(ey));
        break;
      }
      case 'C': {
        const [ax = 0, ay = 0, bx = 0, by = 0, ex = 0, ey = 0] = command.values;
        path.cubicTo(px(ax), py(ay), px(bx), py(by), px(ex), py(ey));
        break;
      }
      case 'Z':
        path.close();
        break;
    }
  }
}
