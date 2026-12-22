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
]);

/** Spellings that differ only on paper. */
const SPELLINGS: Readonly<Record<string, string>> = {
  '1st': 'first',
  '2nd': 'second',
  '3rd': 'third',
  '4th': 'fourth',
  '5th': 'fifth',
  '6th': 'sixth',
  '7th': 'seventh',
  '8th': 'eighth',
  '9th': 'ninth',
  '10th': 'tenth',
  okay: 'ok',
  ctrl: 'control',
  cmd: 'command',
};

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
    .replaceAll('’', "'")
    .replaceAll(/\$(\d+)/g, '$1 dollars')
    .replaceAll('%', ' percent ')
    .replaceAll('-', ' ')
    .split(/\s+/u)
    .map((word) => SPELLINGS[word.replaceAll(/[.,!?;:"]/g, '')] ?? word)
    .join(' ')
    .replaceAll(/\b\d{1,3}\b/g, (digits) => numberWords(Number(digits)))
    .replaceAll(/[^a-z0-9' ]+/g, ' ');
  const words = plain
    .split(' ')
    .map((word) => word.replaceAll(/^'+|'+$/g, ''))
    .filter((word) => word !== '');
  // Whisper sometimes loops on a short clip ("apple, apple, apple"). Collapse the repeats.
  return words.filter((word, index) => index === 0 || word !== words[index - 1]);
}

function sameWord(heard: string, expected: string): boolean {
  return heard === expected || HOMOPHONES.has(`${heard} ${expected}`);
}

/** Whether the heard words say the expected ones. Spacing is not heard: "tea cup" is "teacup". */
export function wordsMatch(expected: string, heard: string): boolean {
  const want = normalizeWords(expected);
  let got = normalizeWords(heard);
  if (want.length === 1 && got.length === 1) {
    const only = got[0] ?? '';
    if (want[0]?.length === 1) got = [LETTER_HOMOPHONES[only] ?? only];
  }
  if (want.join('') === got.join('')) return true;
  return want.length === got.length && want.every((word, index) => sameWord(got[index] ?? '', word));
}

/**
 * Which of the clips transcribed together may be wrong: those whose words were not all heard, or
 * that have extra words next to them. Aligns the two word lists by edit distance.
 */
export function suspectsIn(expected: readonly string[], heard: string): number[] {
  const words: string[] = [];
  const owners: number[] = [];
  for (const [clip, text] of expected.entries()) {
    for (const word of normalizeWords(text)) {
      words.push(word);
      owners.push(clip);
    }
  }
  const got = normalizeWords(heard);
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

  const suspects = new Set<number>();
  const blame = (word: number) => {
    const owner = owners[word];
    if (owner !== undefined) suspects.add(owner);
  };
  let i = words.length;
  let j = got.length;
  while (i > 0 || j > 0) {
    const same = i > 0 && j > 0 && sameWord(got[j - 1] ?? '', words[i - 1] ?? '');
    if (i > 0 && j > 0 && at(i, j) === at(i - 1, j - 1) + (same ? 0 : 1)) {
      if (!same) blame(i - 1);
      i -= 1;
      j -= 1;
    } else if (i > 0 && at(i, j) === at(i - 1, j) + 1) {
      blame(i - 1);
      i -= 1;
    } else {
      // An extra word between two clips could belong to either, so check both.
      blame(i - 1);
      blame(i);
      j -= 1;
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

/** The first sounds each letter's clip may be heard to start with, in the recognizer's alphabet. */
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
  q: ['k'],
  r: ['ɹ', 'r'],
  s: ['s'],
  t: ['t'],
  u: ['ʌ', 'a', 'ə'],
  v: ['v'],
  w: ['w'],
  x: ['k'],
  y: ['j'],
  z: ['z'],
};

/** Whether the first sound heard, ignoring a glottal stop, is the letter's sound. */
export function soundMatches(letter: string, heard: string): boolean {
  const first = heard.split(/\s+/u).find((sound) => sound !== '' && sound !== 'ʔ');
  return first !== undefined && (LETTER_ONSETS[letter] ?? []).some((onset) => first.startsWith(onset));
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
