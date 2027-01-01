import type { Locale } from '../../src/core/strings/locale.ts';
import { spanishWords } from './spanishWords.ts';

/**
 * Compares what a recognizer heard with what a clip should say. Pure, so each rule has a unit test.
 * The recognizers cannot tell some spellings apart, and they write numbers as digits, so both
 * sides are brought to one form first. Everything left over is a real difference: a person either
 * fixes the clip or records it in accepted.json.
 */

const ONES =
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(
    ' ',
  );
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');

/** Words a recognizer writes for a lone letter name. */
const LETTER_HOMOPHONES: Readonly<Record<string, string>> = {
  ay: 'a',
  eh: 'a',
  bee: 'b',
  be: 'b',
  see: 'c',
  sea: 'c',
  dee: 'd',
  ef: 'f',
  gee: 'g',
  aitch: 'h',
  age: 'h',
  eye: 'i',
  jay: 'j',
  kay: 'k',
  el: 'l',
  em: 'm',
  en: 'n',
  oh: 'o',
  pee: 'p',
  pea: 'p',
  cue: 'q',
  queue: 'q',
  are: 'r',
  ar: 'r',
  ess: 's',
  es: 's',
  tea: 't',
  tee: 't',
  you: 'u',
  vee: 'v',
  why: 'y',
  ex: 'x',
  zee: 'z',
  zed: 'z',
};

/** Words that sound the same, as heard then expected. No recognizer can tell them apart. */
const HOMOPHONES = new Set([
  'dear deer',
  'knows nose',
  'pi pie',
  'son sun',
  'flour flower',
  'donut doughnut',
  'genes jeans',
  'pair pear',
  'pear pair',
  'thai tie',
  'lama llama',
  'peas piece',
  'our hour',
  'too two',
  'two too',
  'two to',
  'eight ate',
  'four for',
  'b bee',
  'be bee',
  'no know',
  'passed past',
  'roles rolls',
  'so sew',
  'anne an',
  'cite sight',
  'chords cords',
  'peaks peeks',
  'bite byte',
  'wales whales',
  'add ad',
  'bye by',
  "b's bees",
  "seed's seeds",
  "parents parent's",
  "you're your",
  'fax facts',
  'hey hay',
  'hi high',
  'heard herd',
  'caught cot',
  'matt mat',
  'pac pack',
  'bye buy',
  'rolls roles',
  'where wear',
  'sine sign',
  'hole whole',
  'here hear',
  'right write',
  'rote wrote',
  "they're their",
  'whether weather',
  'creak creek',
  'bee b',
  'eye i',
  'c sea',
  'by buy',
  'won one',
  'then than',
  'have halve',
  'meyer maya',
  'devin devon',
  'nor noor',
]);

/** Spellings that differ only on paper. */
// A map, not an object: a text may say "constructor", and every object has one.
const SPELLINGS: ReadonlyMap<string, string> = new Map([
  ['1st', 'first'],
  ['2nd', 'second'],
  ['3rd', 'third'],
  ['4th', 'fourth'],
  ['5th', 'fifth'],
  ['6th', 'sixth'],
  ['7th', 'seventh'],
  ['8th', 'eighth'],
  ['9th', 'ninth'],
  ['10th', 'tenth'],
  ['okay', 'ok'],
  ['ctrl', 'control'],
  ['cmd', 'command'],
]);

function numberWords(value: number): string {
  if (value < 20) return ONES[value] ?? String(value);
  if (value >= 100) return value % 100 === 0 && value < 1000 ? `${ONES[value / 100] ?? ''} hundred` : String(value);
  const tens = TENS[Math.floor(value / 10) - 2] ?? '';
  return value % 10 === 0 ? tens : `${tens} ${ONES[value % 10] ?? ''}`;
}

/** The words of a text in one spelling: lower case, no punctuation, numbers written out. */
export function normalizeWords(text: string): string[] {
  const plain = text
    .toLowerCase()
    // "Résumé" and "resume" are one word to a recognizer.
    .normalize('NFD')
    .replaceAll(/\p{M}/gu, '')
    .replaceAll('’', "'")
    .replaceAll(/\$(\d{1,3}(?:,\d{3})+|\d+)/g, '$1 dollars')
    // A recognizer writes "$1" for "one dollar" and "$25 list" for "twenty-five-dollar list".
    .replaceAll(/\bdollars\b/g, 'dollar')
    .replaceAll('%', ' percent ')
    .replaceAll(/\b(\d{1,3}),000\b/g, '$1 thousand')
    .replaceAll(/\b([1-9])000\b/g, '$1 thousand')
    .replaceAll(/\ba (hundred|thousand)\b/g, 'one $1')
    .replaceAll('-', ' ')
    // "W-2" and "W2".
    .replaceAll(/\b([a-z])(\d)/g, '$1 $2')
    .split(/\s+/u)
    .map((word) => SPELLINGS.get(word.replaceAll(/[.,!?;:"]/g, '')) ?? word)
    .join(' ')
    .replaceAll(/\b\d{1,3}\b/g, (digits) => numberWords(Number(digits)))
    .replaceAll(/[^a-z0-9' ]+/g, ' ');
  // Repeats stay: "nine one one" heard as "nine one" is a different number.
  return plain
    .split(' ')
    .map((word) => word.replaceAll(/^'+|'+$/g, ''))
    .filter((word) => word !== '');
}

function wordsOf(text: string, lang: Locale): string[] {
  return lang === 'es' ? spanishWords(text) : normalizeWords(text);
}

/** "The ones corners" and "the one's corners" sound the same. */
function withoutApostrophe(word: string): string {
  return word.replace(/'s$/, 's');
}

function sameWord(heard: string, expected: string): boolean {
  return withoutApostrophe(heard) === withoutApostrophe(expected) || HOMOPHONES.has(`${heard} ${expected}`);
}

/** Whether the heard words say the expected ones. Spacing is not heard: "tea cup" is "teacup". */
export function wordsMatch(expected: string, heard: string, lang: Locale = 'en'): boolean {
  const want = wordsOf(expected, lang);
  let got = wordsOf(heard, lang);
  // Whisper sometimes loops on a clip of one word ("apple, apple, apple"). Only there is a repeat
  // surely the recognizer's: a clip of more words must be heard to say each as often as written.
  if (want.length === 1 && got.every((word) => word === got[0])) got = got.slice(0, 1);
  if (want.length === 1 && got.length === 1) {
    const only = got[0] ?? '';
    if (lang === 'en' && want[0]?.length === 1) got = [LETTER_HOMOPHONES[only] ?? only];
  }
  if (want.join('') === got.join('')) return true;
  return want.length === got.length && want.every((word, index) => sameWord(got[index] ?? '', word));
}

/** The edit distance from each prefix of `words` to each prefix of `got`. */
function prefixDistances(words: readonly string[], got: readonly string[]): (i: number, j: number) => number {
  const cost: number[][] = Array.from({ length: words.length + 1 }, () => Array<number>(got.length + 1).fill(0));
  const at = (i: number, j: number) => cost[i]?.[j] ?? 0;
  for (let i = 0; i <= words.length; i += 1) {
    for (let j = 0; j <= got.length; j += 1) {
      const row = cost[i];
      if (row === undefined) continue;
      if (i === 0 || j === 0) row[j] = i + j;
      else {
        const swap = sameWord(got[j - 1] ?? '', words[i - 1] ?? '') ? 0 : 1;
        row[j] = Math.min(at(i - 1, j - 1) + swap, at(i - 1, j) + 1, at(i, j - 1) + 1);
      }
    }
  }
  return at;
}

/**
 * Which of the clips transcribed together may be wrong: those whose words were not all heard, or
 * that have extra words next to them. Aligns the two word lists by edit distance. Several
 * alignments can be equally short, as when two clips share a word and it is heard once, so every
 * clip that any of them faults is a suspect.
 */
export function suspectsIn(expected: readonly string[], heard: string, lang: Locale = 'en'): number[] {
  const words: string[] = [];
  const owners: number[] = [];
  for (const [clip, text] of expected.entries()) {
    for (const word of wordsOf(text, lang)) {
      words.push(word);
      owners.push(clip);
    }
  }
  const got = wordsOf(heard, lang);
  const before = prefixDistances(words, got);
  const fromEnd = prefixDistances(words.toReversed(), got.toReversed());
  const total = before(words.length, got.length);
  /** Whether a shortest alignment takes this step from word i and heard word j. */
  const taken = (i: number, j: number, step: number, nextI: number, nextJ: number) =>
    nextI <= words.length &&
    nextJ <= got.length &&
    before(i, j) + step + fromEnd(words.length - nextI, got.length - nextJ) === total;

  const suspects = new Set<number>();
  const blame = (word: number) => {
    const owner = owners[word];
    if (owner !== undefined) suspects.add(owner);
  };
  for (let i = 0; i <= words.length; i += 1) {
    for (let j = 0; j <= got.length; j += 1) {
      const wrong = !sameWord(got[j] ?? '', words[i] ?? '');
      // A word not heard, or heard as another.
      if (taken(i, j, 1, i + 1, j) || (wrong && taken(i, j, 1, i + 1, j + 1))) blame(i);
      // An extra word between two clips could belong to either, so check both.
      if (taken(i, j, 1, i, j + 1)) {
        blame(i - 1);
        blame(i);
      }
    }
  }
  return [...suspects].toSorted((a, b) => a - b);
}

/** A difference a person has judged not to be a fault in the clip. */
export interface Accepted {
  readonly speech: string;
  readonly heard: string;
  readonly why: string;
}

/**
 * The word rules drop every symbol outside a to z. A transcript with any other symbol, such as the
 * phonemes heard in a letter sound, is compared as it is, with only its spacing tidied.
 */
function heardForm(heard: string): string {
  return /^[\p{ASCII}’“”…]*$/u.test(heard) ? normalizeWords(heard).join(' ') : heard.trim().split(/\s+/u).join(' ');
}

/** The key one accepted difference answers to. A different mistake in the same clip does not match. */
function acceptedKey(speech: string, heard: string): string {
  return `${speech}\u0000${heardForm(heard)}`;
}

export function isAccepted(accepted: readonly Accepted[], speech: string, heard: string): boolean {
  const key = acceptedKey(speech, heard);
  return accepted.some((entry) => acceptedKey(entry.speech, entry.heard) === key);
}

/**
 * How each letter's clip may be heard to start, in the recognizer's alphabet. Q and x are two
 * sounds, spaced here: with only the first, a clip that lost the rest would pass as a "c".
 */
const LETTER_ONSETS: Readonly<Record<string, readonly string[]>> = {
  // Vowels list several symbols: the recognizer is trained on sentences and blurs lone vowels.
  a: ['æ', 'a', 'ɛ'],
  b: ['b'],
  c: ['k'],
  d: ['d'],
  e: ['ɛ', 'e', 'a'],
  f: ['f'],
  g: ['ɡ'],
  h: ['h', 'x', 'ħ'],
  i: ['ɪ', 'i', 'e'],
  j: ['dʒ', 'tɕ', 'ts'],
  k: ['k'],
  l: ['l'],
  m: ['m'],
  n: ['n'],
  o: ['ɑ', 'a', 'ɔ'],
  p: ['p'],
  q: ['k w'],
  r: ['ɹ', 'r'],
  s: ['s'],
  t: ['t'],
  u: ['ʌ', 'a', 'ə'],
  v: ['v'],
  w: ['w'],
  x: ['k s'],
  y: ['j'],
  z: ['z'],
  // "s." is the recognizer's Mandarin symbol for a sh, which it writes before a lone vowel.
  sh: ['ʃ', 's.'],
  ch: ['tʃ', 'tɕ', 'ʧ'],
  ng: ['ŋ'],
  th: ['θ'],
  ai: ['eɪ', 'e', 'a'],
  ee: ['i', 'ɪ'],
  oa: ['oʊ', 'o', 'ɔ'],
  oo: ['u', 'ʊ'],
  longI: ['aɪ', 'a'],
};

/** Whether the first sounds heard, ignoring glottal stops, are the letter's. */
export function soundMatches(letter: string, heard: string): boolean {
  const sounds = heard.split(/\s+/u).filter((sound) => sound !== '' && sound !== 'ʔ');
  return (LETTER_ONSETS[letter] ?? []).some((onset) =>
    onset.split(' ').every((part, index) => sounds[index]?.startsWith(part) === true),
  );
}

/** The length of an Ogg Opus file, from the sample count on its last page. */
export function oggDurationMs(bytes: Uint8Array): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let at = bytes.length - 27; at >= 0; at -= 1) {
    if (view.getUint32(at) === 0x4f_67_67_53) return Number(view.getBigUint64(at + 6, true)) / 48;
  }
  throw new Error('Not an Ogg file.');
}

/** Groups clips into windows of at most `windowMs`, so one recognizer pass covers many clips. */
export function planWindows<T>(
  clips: readonly T[],
  durationMs: (clip: T) => number,
  windowMs: number,
  gapMs: number,
): T[][] {
  const windows: T[][] = [];
  let current: T[] = [];
  let filled = 0;
  for (const clip of clips) {
    const length = durationMs(clip) + gapMs;
    if (current.length > 0 && filled + length > windowMs) {
      windows.push(current);
      current = [];
      filled = 0;
    }
    current.push(clip);
    filled += length;
  }
  if (current.length > 0) windows.push(current);
  return windows;
}
