import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';
import { getActiveLocale } from '../../../../core/strings/defineStrings.ts';

export type NameShowcase = 'door-sign' | 'flag' | 'boat';
type NameHelp = 'key' | 'row' | 'none';

export interface NameLevel {
  readonly sampleName: string;
  readonly showcase: NameShowcase;
  readonly help: NameHelp;
}

export const SHOWCASES: readonly NameShowcase[] = ['door-sign', 'flag', 'boat'];

export const SAMPLE_NAMES: readonly string[] = ['Fox', 'Bear', 'Deer', 'Otter', 'Duck', 'Robin', 'Panda', 'Owl'];
const SAMPLE_NAMES_ES: readonly string[] = ['Zorro', 'Oso', 'Venado', 'Nutria', 'Pato', 'Rana', 'Panda', 'Lobo'];

/** Long enough to look at the finished sign after the tick over it has faded (900 ms). */
export const DONE_PAUSE_MS = 2600;

/** Maps typographic punctuation variants to the plain ASCII keys on standard keyboards. */
const PUNCTUATION_MAP: Readonly<Record<string, string>> = {
  '\u2018': "'",
  '\u2019': "'",
  '\u201A': "'",
  '\u201B': "'",
  '\u02BC': "'",
  '\u2032': "'",
  '\u201C': '"',
  '\u201D': '"',
  '\u201E': '"',
  '\u201F': '"',
  '\u2033': '"',
  '\u2010': '-',
  '\u2011': '-',
  '\u2012': '-',
  '\u2013': '-',
  '\u2014': '-',
  '\u2015': '-',
  '\u2212': '-',
  '\u00A0': ' ',
  '\u2007': ' ',
  '\u202F': ' ',
};

/** Latin letters that do not decompose under Unicode NFD. */
const NON_DECOMPOSING_LETTERS: Readonly<Record<string, string>> = {
  ø: 'o',
  Ø: 'O',
  đ: 'd',
  Đ: 'D',
  ł: 'l',
  Ł: 'L',
  ð: 'd',
  Ð: 'D',
  þ: 't',
  Þ: 'T',
  ħ: 'h',
  Ħ: 'H',
  ŧ: 't',
  Ŧ: 'T',
  ŋ: 'n',
  Ŋ: 'N',
};

export function normalizeNameChar(char: string): string {
  return PUNCTUATION_MAP[char] ?? char;
}

/** Splits a name into NFC-normalized grapheme clusters so combining marks stay with their letter. */
export function nameChars(name: string): string[] {
  const normalized = name.trim().normalize('NFC');
  if (normalized.length === 0) return [];
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  return Array.from(segmenter.segment(normalized), (part) => part.segment);
}

export function baseChar(char: string): string {
  const punct = normalizeNameChar(char);
  const mapped = NON_DECOMPOSING_LETTERS[punct];
  if (mapped !== undefined) return mapped;
  const stripped = punct.normalize('NFD').replaceAll(/\p{Diacritic}/gu, '');
  const first = Array.from(stripped)[0];
  if (first === undefined) return punct;
  return NON_DECOMPOSING_LETTERS[first] ?? first;
}

/** The character looked up on the keyboard layout for one grapheme slot. */
export function lookupNameChar(char: string, allowAnyCase: boolean): string {
  const base = baseChar(char);
  return allowAnyCase ? base.toLowerCase() : base;
}

/** Whether a typed character matches the expected character in a name. */
export function matchesNameChar(typed: string, want: string, allowAnyCase: boolean): boolean {
  if (typed === want) return true;
  if (allowAnyCase && typed.toLowerCase() === want.toLowerCase()) return true;
  const baseWant = baseChar(want);
  const baseTyped = baseChar(typed);
  if (baseTyped === baseWant) return true;
  return allowAnyCase && baseTyped.toLowerCase() === baseWant.toLowerCase();
}

export interface SignBounds {
  readonly maxWidth: number;
  readonly maxHeight: number;
  readonly centerX: number;
  readonly centerY: number;
  readonly singleMaxFont: number;
  readonly doubleMaxFont: number;
  readonly singleBreakAt: number;
}

/** Safe inner text boxes for each SVG showcase (viewBox 0 0 420 200). */
export const SIGN_BOUNDS: Readonly<Record<NameShowcase, SignBounds>> = {
  'door-sign': {
    maxWidth: 296,
    maxHeight: 76,
    centerX: 210,
    centerY: 118,
    singleMaxFont: 46,
    doubleMaxFont: 34,
    singleBreakAt: 13,
  },
  flag: {
    maxWidth: 260,
    maxHeight: 84,
    centerX: 204,
    centerY: 86,
    singleMaxFont: 46,
    doubleMaxFont: 34,
    singleBreakAt: 12,
  },
  boat: {
    maxWidth: 230,
    maxHeight: 46,
    centerX: 210,
    centerY: 135,
    singleMaxFont: 40,
    doubleMaxFont: 21,
    singleBreakAt: 11,
  },
};

export interface FittedSignText {
  readonly lines: readonly string[];
  readonly fontSize: number;
  readonly maxWidth: number;
}

/** Splits a long name into at most two balanced lines and picks an initial SVG font size. */
export function fitSignText(name: string, showcase: NameShowcase): FittedSignText {
  const bounds = SIGN_BOUNDS[showcase];
  const graphemes = nameChars(name);
  const lines = splitNameLines(graphemes, bounds.singleBreakAt);
  const longestLine = Math.max(1, ...lines.map((line) => nameChars(line).length));
  const maxFont = lines.length === 1 ? bounds.singleMaxFont : bounds.doubleMaxFont;
  const maxByHeight = lines.length === 1 ? bounds.maxHeight : bounds.maxHeight / (lines.length * 1.15);
  const estimatedByWidth = bounds.maxWidth / (longestLine * 0.68);
  const fontSize = Math.max(10, Math.min(maxFont, maxByHeight, estimatedByWidth));
  return { lines, fontSize, maxWidth: bounds.maxWidth };
}

function splitNameLines(graphemes: readonly string[], singleBreakAt: number): string[] {
  const full = graphemes.join('');
  if (graphemes.length <= singleBreakAt) return [full];
  const mid = graphemes.length / 2;
  let bestSpace = -1;
  let bestDistance = Number.POSITIVE_INFINITY;
  graphemes.forEach((ch, index) => {
    if (ch !== ' ') return;
    const distance = Math.abs(index - mid);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestSpace = index;
    }
  });
  if (bestSpace > 0 && bestSpace < graphemes.length - 1) {
    return [graphemes.slice(0, bestSpace).join(''), graphemes.slice(bestSpace + 1).join('')];
  }
  const split = Math.ceil(graphemes.length / 2);
  return [graphemes.slice(0, split).join(''), graphemes.slice(split).join('')];
}

export function generateLevel(seed: number, difficulty: number, band: Band): NameLevel {
  const max = band === 'band-3-5' ? 3 : 5;
  if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > max) {
    throw new RangeError(`Type your name has difficulty 1 to ${String(max)} for ${band}, not ${String(difficulty)}.`);
  }
  const random = createRandom(seed);
  const help: NameHelp = band === 'band-3-5' ? 'key' : difficulty <= 2 ? 'key' : difficulty <= 4 ? 'row' : 'none';
  const names = getActiveLocale() === 'es' ? SAMPLE_NAMES_ES : SAMPLE_NAMES;
  return {
    sampleName: random.pick(names),
    showcase: random.pick(SHOWCASES),
    help,
  };
}
