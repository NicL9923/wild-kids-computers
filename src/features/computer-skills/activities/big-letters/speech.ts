import type { SpokenHandle, StringHandle } from '../../../../core/strings/defineStrings.ts';
import { letterNames } from '../../../../core/strings/shared/index.ts';
import { isLetter } from '../../shared/keyboardLayout.ts';
import type { ShiftItem, ShiftWord } from './level.ts';
import { strings } from './strings.ts';

/** What the voice says for each sign. */
const SIGN_NAMES: Readonly<Record<string, SpokenHandle>> = {
  '!': strings.exclamation,
  '@': strings.at,
  '#': strings.hash,
  $: strings.dollar,
  '%': strings.percent,
  '&': strings.and,
  '*': strings.asterisk,
  '(': strings.openBracket,
  ')': strings.closeBracket,
  '?': strings.question,
  ':': strings.colon,
  '"': strings.quote,
  '+': strings.plusSign,
  _: strings.underscore,
  '<': strings.lessThan,
  '>': strings.greaterThan,
};

const WORD_NAMES: Readonly<Record<ShiftWord, SpokenHandle>> = {
  'Hi!': strings.hi,
  'Go!': strings.go,
  'OK?': strings.ok,
  'Yes!': strings.yes,
  'Who?': strings.who,
  'Up!': strings.up,
  'Me?': strings.me,
  'No!': strings.no,
};

function isShiftWord(text: string): text is ShiftWord {
  return Object.hasOwn(WORD_NAMES, text);
}

/** How the voice names one character: "capital" and the letter, a small letter, or a sign. */
export function charSpeech(char: string): SpokenHandle[] {
  const lower = char.toLowerCase();
  if (isLetter(lower)) return char === lower ? [letterNames[lower]] : [strings.capital, letterNames[lower]];
  const sign = SIGN_NAMES[char];
  if (sign === undefined) throw new RangeError(`Big letters has no name for "${char}".`);
  return [sign];
}

const UPPER_LETTERS = {
  a: strings.upperA,
  b: strings.upperB,
  c: strings.upperC,
  d: strings.upperD,
  e: strings.upperE,
  f: strings.upperF,
  g: strings.upperG,
  h: strings.upperH,
  i: strings.upperI,
  j: strings.upperJ,
  k: strings.upperK,
  l: strings.upperL,
  m: strings.upperM,
  n: strings.upperN,
  o: strings.upperO,
  p: strings.upperP,
  q: strings.upperQ,
  r: strings.upperR,
  s: strings.upperS,
  t: strings.upperT,
  u: strings.upperU,
  v: strings.upperV,
  w: strings.upperW,
  x: strings.upperX,
  y: strings.upperY,
  z: strings.upperZ,
} as const satisfies Readonly<Record<string, StringHandle>>;

/** How the voice names an item: the word as a word, otherwise its one character. */
export function itemSpeech(item: Pick<ShiftItem, 'kind' | 'text'>): SpokenHandle[] {
  if (item.kind !== 'word') return charSpeech(item.text);
  if (!isShiftWord(item.text)) throw new RangeError(`Big letters has no word "${item.text}".`);
  return [WORD_NAMES[item.text]];
}

/** What the instruction line prints for an item, showing capital letters in upper case. */
export function itemShown(item: Pick<ShiftItem, 'kind' | 'text'>): StringHandle[] {
  if (item.kind !== 'word') {
    const lower = item.text.toLowerCase();
    if (isLetter(lower) && item.text !== lower) return [strings.capital, UPPER_LETTERS[lower]];
  }
  return itemSpeech(item);
}
