/**
 * The keys of the keyboard picture, named by `KeyboardEvent.code`: the physical place of a key,
 * whatever letter the layout puts on it. The picture is a plain US layout. Widths are in key
 * units; every main row adds up to MAIN_WIDTH, so the right edge is straight.
 */

const MAIN_WIDTH = 15;
/** The arrow keys sit to the right of the main block, after a half-key gap. */
const ARROW_GAP = 0.5;
export const PICTURE_WIDTH = MAIN_WIDTH + ARROW_GAP + 3;
export const PICTURE_ROWS = 5;

/** What a key shows: a letter, a digit, a punctuation mark, a drawn symbol, or nothing. */
type KeyFace =
  | { readonly kind: 'letter'; readonly letter: Letter }
  | { readonly kind: 'digit'; readonly digit: number }
  | { readonly kind: 'punctuation'; readonly glyph: string }
  | { readonly kind: 'symbol'; readonly symbol: 'enter' | 'backspace' | 'shift' | 'caps-lock' | 'tab' | 'arrow' }
  | { readonly kind: 'blank' };

export const LETTERS = [
  'a',
  'b',
  'c',
  'd',
  'e',
  'f',
  'g',
  'h',
  'i',
  'j',
  'k',
  'l',
  'm',
  'n',
  'o',
  'p',
  'q',
  'r',
  's',
  't',
  'u',
  'v',
  'w',
  'x',
  'y',
  'z',
] as const;

export type Letter = (typeof LETTERS)[number];

export function isLetter(value: string): value is Letter {
  return (LETTERS as readonly string[]).includes(value);
}

export interface PictureKey {
  /** The `KeyboardEvent.code` of the key. */
  readonly code: string;
  readonly row: number;
  /** Left edge and width, in key units. */
  readonly x: number;
  readonly width: number;
  readonly face: KeyFace;
  /** For an arrow key, which way it points, in degrees clockwise from up. */
  readonly turn?: number;
  /** For a key taller than one row, how many rows it takes. */
  readonly rows?: number;
}

type Spec = readonly [code: string, width: number, face?: KeyFace];

const blank: KeyFace = { kind: 'blank' };
const letter = (value: Letter): Spec => [`Key${value.toUpperCase()}`, 1, { kind: 'letter', letter: value }];
const digit = (value: number): Spec => [`Digit${String(value)}`, 1, { kind: 'digit', digit: value }];
const punctuation = (code: string, glyph: string): Spec => [code, 1, { kind: 'punctuation', glyph }];
const symbol = (code: string, width: number, value: 'enter' | 'backspace' | 'shift' | 'caps-lock' | 'tab'): Spec => [
  code,
  width,
  { kind: 'symbol', symbol: value },
];
const letters = (values: readonly Letter[]): Spec[] => values.map(letter);

const ROWS: readonly (readonly Spec[])[] = [
  [
    ['Backquote', 1],
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(digit),
    punctuation('Minus', '-'),
    punctuation('Equal', '='),
    symbol('Backspace', 2, 'backspace'),
  ],
  [
    symbol('Tab', 1.5, 'tab'),
    ...letters(['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p']),
    ['BracketLeft', 1],
    ['BracketRight', 1],
    ['Backslash', 1.5],
  ],
  [
    symbol('CapsLock', 1.75, 'caps-lock'),
    ...letters(['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l']),
    punctuation('Semicolon', ';'),
    punctuation('Quote', "'"),
    symbol('Enter', 2.25, 'enter'),
  ],
  [
    symbol('ShiftLeft', 2.25, 'shift'),
    ...letters(['z', 'x', 'c', 'v', 'b', 'n', 'm']),
    punctuation('Comma', ','),
    punctuation('Period', '.'),
    punctuation('Slash', '/'),
    symbol('ShiftRight', 2.75, 'shift'),
  ],
  [
    ['ControlLeft', 2],
    ['AltLeft', 2],
    ['Space', 7],
    ['AltRight', 2],
    ['ControlRight', 2],
  ],
];

/** An ISO keyboard: a tall Enter, a key beside it, and one more beside the left Shift. */
const ISO_ROWS: typeof ROWS = [
  ROWS[0] ?? [],
  [symbol('Tab', 1.75, 'tab'), ...(ROWS[1] ?? []).slice(1, -1)],
  [...(ROWS[2] ?? []).slice(0, -1), ['Backslash', 1]],
  [symbol('ShiftLeft', 1.25, 'shift'), ['IntlBackslash', 1], ...(ROWS[3] ?? []).slice(1)],
  ROWS[4] ?? [],
];

function layout(rows: typeof ROWS): PictureKey[] {
  const keys: PictureKey[] = [];
  rows.forEach((specs, row) => {
    let x = 0;
    for (const [code, width, face = blank] of specs) {
      keys.push({ code, row, x, width, face });
      x += width;
    }
  });
  const arrowsX = MAIN_WIDTH + ARROW_GAP;
  const arrow: KeyFace = { kind: 'symbol', symbol: 'arrow' };
  keys.push(
    { code: 'ArrowUp', row: 3, x: arrowsX + 1, width: 1, face: arrow, turn: 0 },
    { code: 'ArrowLeft', row: 4, x: arrowsX, width: 1, face: arrow, turn: 270 },
    { code: 'ArrowDown', row: 4, x: arrowsX + 1, width: 1, face: arrow, turn: 180 },
    { code: 'ArrowRight', row: 4, x: arrowsX + 2, width: 1, face: arrow, turn: 90 },
  );
  return keys;
}

export const PICTURE_KEYS: readonly PictureKey[] = layout(ROWS);

export const ISO_PICTURE_KEYS: readonly PictureKey[] = [
  ...layout(ISO_ROWS),
  { code: 'Enter', row: 1, x: 13.75, width: 1.25, rows: 2, face: { kind: 'symbol', symbol: 'enter' } },
];

/** The code of the key that carries a letter in the picture, such as `KeyB` for b. */
export function letterCode(value: Letter): string {
  return `Key${value.toUpperCase()}`;
}

/** The picture's row of a key, or null for a key the picture does not show. */
export function rowOf(code: string): number | null {
  return PICTURE_KEYS.find((key) => key.code === code)?.row ?? null;
}
