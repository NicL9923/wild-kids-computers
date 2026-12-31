import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { strings as letterSounds } from '../../../core/strings/shared/letterSounds.ts';
import { isLetter, letterName, sameSound, type Letter } from './alphabet.ts';
import { strings as phonicsSounds } from './strings.ts';

/**
 * Shared phonics scope, sequence, and grapheme lookups for reading and spelling activities.
 * Pure data and lookups with no React imports, so level generators and Playwright can use it.
 */

export const DIGRAPHS = ['sh', 'ch', 'th', 'ck'] as const;
export const LATER_DIGRAPHS = ['ng', 'wh'] as const;
export const ALL_DIGRAPHS = [...DIGRAPHS, ...LATER_DIGRAPHS] as const;

export const VOWEL_TEAMS = ['ai', 'ee', 'ea', 'oa', 'oo'] as const;
export const LATER_VOWEL_TEAMS = ['ay', 'igh', 'ow', 'ou', 'oi'] as const;
export const ALL_VOWEL_TEAMS = [...VOWEL_TEAMS, ...LATER_VOWEL_TEAMS] as const;

export const R_CONTROLLED = ['ar', 'or', 'er'] as const;
export const FINAL_E_PATTERNS = ['a_e', 'i_e', 'o_e', 'u_e'] as const;

export type Digraph = (typeof DIGRAPHS)[number];
export type LaterDigraph = (typeof LATER_DIGRAPHS)[number];
export type AnyDigraph = (typeof ALL_DIGRAPHS)[number];
export type VowelTeam = (typeof VOWEL_TEAMS)[number];
export type LaterVowelTeam = (typeof LATER_VOWEL_TEAMS)[number];
export type AnyVowelTeam = (typeof ALL_VOWEL_TEAMS)[number];
export type RControlled = (typeof R_CONTROLLED)[number];
export type FinalEPattern = (typeof FINAL_E_PATTERNS)[number];
export type Grapheme = Letter | AnyDigraph | AnyVowelTeam | RControlled;
export type PhonicsSpelling = Grapheme | FinalEPattern;

export interface PhonicsStep {
  readonly step: number;
  readonly id: string;
  readonly spellings: readonly PhonicsSpelling[];
}

/**
 * One shared systematic phonics order used across letter, blending, spelling, and reading games.
 * Each step adds 3 to 5 spellings. Steps 1 to 7 introduce all 26 letters starting with m, s, a, t,
 * p, i, n, d; step 8 adds consonant digraphs; step 9 adds final-e long vowels; step 10 adds core
 * vowel teams; steps 11 to 13 add later digraphs, vowel spellings, diphthongs, and r-controlled
 * vowels.
 */
export const PHONICS_STEPS: readonly PhonicsStep[] = [
  { step: 1, id: 'step-1-msat', spellings: ['m', 's', 'a', 't'] },
  { step: 2, id: 'step-2-pind', spellings: ['p', 'i', 'n', 'd'] },
  { step: 3, id: 'step-3-ogck', spellings: ['o', 'g', 'c', 'k'] },
  { step: 4, id: 'step-4-eurh', spellings: ['e', 'u', 'r', 'h'] },
  { step: 5, id: 'step-5-bflv', spellings: ['b', 'f', 'l', 'v'] },
  { step: 6, id: 'step-6-wjz', spellings: ['w', 'j', 'z'] },
  { step: 7, id: 'step-7-yqx', spellings: ['y', 'q', 'x'] },
  { step: 8, id: 'step-8-digraphs', spellings: ['sh', 'ch', 'th', 'ck'] },
  { step: 9, id: 'step-9-final-e', spellings: ['a_e', 'i_e', 'o_e', 'u_e'] },
  { step: 10, id: 'step-10-vowel-teams', spellings: ['ai', 'ee', 'ea', 'oa', 'oo'] },
  { step: 11, id: 'step-11-ng-wh-ay-igh', spellings: ['ng', 'wh', 'ay', 'igh'] },
  { step: 12, id: 'step-12-ow-ou-oi', spellings: ['ow', 'ou', 'oi'] },
  { step: 13, id: 'step-13-r-controlled', spellings: ['ar', 'or', 'er'] },
];

export const MAX_PHONICS_STEP = PHONICS_STEPS.length;

/** Small set of learned high-frequency exception words permitted in decodable sentences and stories. */
export const LEARNED_EXCEPTIONS: ReadonlySet<string> = new Set([
  'a',
  'i',
  'the',
  'to',
  'is',
  'was',
  'of',
  'said',
  'you',
  'he',
  'she',
  'we',
  'me',
  'be',
  'no',
  'go',
  'so',
  'do',
  'my',
  'by',
  'into',
  'one',
  'two',
  'are',
  'have',
  'they',
  'what',
  'where',
  'there',
  'here',
  'come',
  'some',
  'from',
  'all',
  'little',
  'put',
  'want',
  'were',
  'could',
  'would',
  'has',
  'his',
  'as',
  'your',
  'their',
]);

/**
 * Multi-letter spellings not yet taught in PHONICS_STEPS. Checked during decodability validation so
 * words such as `chair` (`air`), `phone` (`ph`), or `saw` (`aw`) are never falsely accepted as
 * sums of smaller taught graphemes.
 */
const UNTAUGHT_PATTERNS = [
  'igh', // guarded by order: handled when taught at step 11
  'air',
  'ear',
  'eer',
  'oor',
  'our',
  'ire',
  'ore',
  'ure',
  'tch',
  'dge',
  'ph',
  'kn',
  'wr',
  'gn',
  'mb',
  'au',
  'aw',
  'ew',
  'ue',
  'ey',
  'ie',
  'oe',
  'oy',
  'ir',
  'ur',
] as const;

const UNTAUGHT_MULTI: readonly string[] = UNTAUGHT_PATTERNS.filter((pattern) => pattern !== 'igh');

export function isDigraph(value: string): value is Digraph {
  return (DIGRAPHS as readonly string[]).includes(value);
}

export function isAnyDigraph(value: string): value is AnyDigraph {
  return (ALL_DIGRAPHS as readonly string[]).includes(value);
}

export function isVowelTeam(value: string): value is VowelTeam {
  return (VOWEL_TEAMS as readonly string[]).includes(value);
}

export function isAnyVowelTeam(value: string): value is AnyVowelTeam {
  return (ALL_VOWEL_TEAMS as readonly string[]).includes(value);
}

export function isRControlled(value: string): value is RControlled {
  return (R_CONTROLLED as readonly string[]).includes(value);
}

export function isGrapheme(value: string): value is Grapheme {
  return isLetter(value) || isAnyDigraph(value) || isAnyVowelTeam(value) || isRControlled(value);
}

/** All spellings introduced up to and including `step` (1 to MAX_PHONICS_STEP). */
export function spellingsThroughStep(step: number): readonly PhonicsSpelling[] {
  if (!Number.isInteger(step) || step < 1 || step > MAX_PHONICS_STEP) {
    throw new RangeError(`Phonics step must be 1 to ${String(MAX_PHONICS_STEP)}, not ${String(step)}.`);
  }
  return PHONICS_STEPS.slice(0, step).flatMap((entry) => entry.spellings);
}

/** All single letters introduced up to and including `step`. */
export function lettersThroughStep(step: number): readonly Letter[] {
  return spellingsThroughStep(step).filter(isLetter);
}

/** The step number that introduces `spelling`, or null if `spelling` is not in PHONICS_STEPS. */
export function stepOfSpelling(spelling: string): number | null {
  for (const entry of PHONICS_STEPS) {
    if ((entry.spellings as readonly string[]).includes(spelling)) return entry.step;
  }
  return null;
}

/**
 * Final-e words whose single interior vowel says its long name and whose final e is silent.
 * Voiced s words (rose, nose) map s to the z sound when sounded out.
 */
const FINAL_E_LONG_VOWELS: Readonly<Record<string, SpokenHandle>> = {
  a: letterSounds.ai,
  i: letterSounds.longI,
  o: letterSounds.oa,
  u: phonicsSounds.longU,
};

/** Final-e u_e words that say /uː/ instead of /juː/ (e.g. flute, rule). */
const FINAL_E_OO_U_WORDS = new Set(['flute', 'June', 'june', 'rule', 'tube', 'rude']);

const FINAL_E_VOICED_S = new Set(['rose', 'nose', 'hose', 'close', 'chose']);

/** Words where `ow` says long /oʊ/ (as in snow) instead of /aʊ/ (as in cow, owl). */
const LONG_O_OW_WORDS = new Set([
  'snow',
  'crow',
  'grow',
  'glow',
  'slow',
  'show',
  'blow',
  'bowl',
  'flow',
  'low',
  'row',
  'mow',
  'tow',
  'throw',
  'yellow',
  'window',
  'pillow',
  'shadow',
  'follow',
]);

/** Words where `oo` says short /ʊ/ or `th`/`s` is voiced are handled via standard grapheme tiles. */

/** Splits a lowercase ASCII word into graphemes, grouping trigraphs, digraphs, vowel teams, and r-controlled pairs. */
export function graphemesOf(word: string): Grapheme[] {
  const result: Grapheme[] = [];
  let index = 0;
  while (index < word.length) {
    const tri = word.slice(index, index + 3);
    if (tri === 'igh') {
      result.push('igh');
      index += 3;
      continue;
    }
    const pair = word.slice(index, index + 2);
    if (isAnyDigraph(pair) || isAnyVowelTeam(pair) || isRControlled(pair)) {
      result.push(pair);
      index += 2;
      continue;
    }
    const char = word.charAt(index);
    if (!isLetter(char)) throw new RangeError(`"${word}" has "${char}", which is not a lowercase letter.`);
    result.push(char);
    index += 1;
  }
  return result;
}

const SINGLE_CONSONANT_LETTERS = new Set([
  'b',
  'c',
  'd',
  'f',
  'g',
  'h',
  'j',
  'k',
  'l',
  'm',
  'n',
  'p',
  'q',
  'r',
  's',
  't',
  'v',
  'w',
  'x',
  'y',
  'z',
]);

/** True when a grapheme sequence ends in a single-vowel + single-consonant + silent `e` pattern. */
function finalEPatternOfParts(parts: readonly Grapheme[]): FinalEPattern | null {
  if (parts.length < 3 || parts.at(-1) !== 'e') return null;
  const consonant = parts.at(-2);
  const vowel = parts.at(-3);
  if (consonant === undefined || !SINGLE_CONSONANT_LETTERS.has(consonant)) return null;
  if (vowel === 'a') return 'a_e';
  if (vowel === 'i') return 'i_e';
  if (vowel === 'o') return 'o_e';
  if (vowel === 'u') return 'u_e';
  return null;
}

/**
 * Extracts every spelling token needed to decode a lowercase word (including any untaught multi-letter
 * patterns so callers can reject words that rely on untaught spellings).
 */
export function wordSpellings(rawWord: string): readonly string[] {
  const word = rawWord.toLowerCase();
  if (!/^[a-z]+$/.test(word)) {
    throw new RangeError(`"${rawWord}" must contain plain ASCII letters only.`);
  }
  const tokens: string[] = [];
  let index = 0;
  while (index < word.length) {
    const rest = word.slice(index);
    // Check untaught 3-letter patterns first (e.g. `air` in `chair`, `tch`, `dge`).
    const untaught3 = UNTAUGHT_MULTI.find((pattern) => pattern.length === 3 && rest.startsWith(pattern));
    if (untaught3 !== undefined) {
      tokens.push(untaught3);
      index += 3;
      continue;
    }
    if (rest.startsWith('igh')) {
      tokens.push('igh');
      index += 3;
      continue;
    }
    const untaught2 = UNTAUGHT_MULTI.find((pattern) => pattern.length === 2 && rest.startsWith(pattern));
    if (untaught2 !== undefined) {
      tokens.push(untaught2);
      index += 2;
      continue;
    }
    const pair = word.slice(index, index + 2);
    if (isAnyDigraph(pair) || isAnyVowelTeam(pair) || isRControlled(pair)) {
      tokens.push(pair);
      index += 2;
      continue;
    }
    tokens.push(word.charAt(index));
    index += 1;
  }

  // Collapse a trailing V + C + e into the corresponding final-e pattern token.
  if (tokens.length >= 3 && tokens.at(-1) === 'e') {
    const consonant = tokens.at(-2);
    const vowel = tokens.at(-3);
    if (
      consonant !== undefined &&
      SINGLE_CONSONANT_LETTERS.has(consonant) &&
      (vowel === 'a' || vowel === 'i' || vowel === 'o' || vowel === 'u')
    ) {
      const pattern: FinalEPattern = `${vowel}_e`;
      return [...tokens.slice(0, -3), pattern, consonant];
    }
  }
  return tokens;
}

/**
 * Returns every spelling in `word` not taught by `maxStep` (empty when the word is decodable at
 * `maxStep`, or when `word` is in `exceptions`). Also flags trailing silent `e` words whose pattern
 * is not a taught final-e (e.g. `house`, `horse`, `give`) unless listed as an exception.
 */
export function untaughtSpellingsInWord(
  rawWord: string,
  maxStep: number,
  exceptions: ReadonlySet<string> = new Set(),
): readonly string[] {
  const word = rawWord.toLowerCase();
  if (exceptions.has(word)) return [];
  const allowed = new Set<string>(spellingsThroughStep(maxStep));
  const spellings = wordSpellings(word);
  const missing: string[] = [];
  for (const token of spellings) {
    if (!allowed.has(token) && !missing.includes(token)) missing.push(token);
  }
  // A trailing `e` after a consonant cluster or vowel team (e.g. `house`, `apple`) is not a
  // regular short-e ending; reject it unless explicitly allowed as an exception.
  if (word.length > 2 && word.endsWith('e') && !word.endsWith('ee') && spellings.at(-1) === 'e') {
    missing.push('silent-e');
  }
  return missing;
}

/** True when every spelling in `word` has been taught by `maxStep` (or `word` is in `exceptions`). */
export function isWordDecodableAtStep(
  word: string,
  maxStep: number,
  exceptions: ReadonlySet<string> = new Set(),
): boolean {
  return untaughtSpellingsInWord(word, maxStep, exceptions).length === 0;
}

/** Lowest phonics step at which `word` is fully decodable, or null if it uses an untaught spelling. */
export function stepRequiredForWord(word: string): number | null {
  for (let step = 1; step <= MAX_PHONICS_STEP; step += 1) {
    if (isWordDecodableAtStep(word, step)) return step;
  }
  return null;
}

/** Checks every word in a sentence (stripping punctuation) against `maxStep` and `exceptions`. */
export function untaughtWordsInText(
  text: string,
  maxStep: number,
  exceptions: ReadonlySet<string> = LEARNED_EXCEPTIONS,
): readonly { readonly word: string; readonly untaught: readonly string[] }[] {
  const words = text.match(/[A-Za-z]+/g) ?? [];
  const problems: { readonly word: string; readonly untaught: readonly string[] }[] = [];
  for (const word of words) {
    const untaught = untaughtSpellingsInWord(word, maxStep, exceptions);
    if (untaught.length > 0) problems.push({ word, untaught });
  }
  return problems;
}

/** The spoken sound for a single letter, consonant digraph, vowel team, or r-controlled vowel. */
export function graphemeSound(grapheme: Grapheme): SpokenHandle {
  if (isLetter(grapheme)) return letterSounds[grapheme];
  switch (grapheme) {
    case 'sh':
      return letterSounds.sh;
    case 'ch':
      return letterSounds.ch;
    case 'th':
      return letterSounds.th;
    case 'ck':
      return letterSounds.k;
    case 'ng':
      return phonicsSounds.ng;
    case 'wh':
      return letterSounds.w;
    case 'ai':
    case 'ay':
      return letterSounds.ai;
    case 'ee':
    case 'ea':
      return letterSounds.ee;
    case 'igh':
      return letterSounds.longI;
    case 'oa':
      return letterSounds.oa;
    case 'oo':
      return letterSounds.oo;
    case 'ow':
    case 'ou':
      return phonicsSounds.ou;
    case 'oi':
      return phonicsSounds.oi;
    case 'ar':
      return phonicsSounds.ar;
    case 'or':
      return phonicsSounds.or;
    case 'er':
      return phonicsSounds.er;
  }
}

/** True for graphemes that say the exact same sound, so two never compete as choices or spares. */
export function sameGraphemeSound(a: Grapheme, b: Grapheme): boolean {
  if (a === b) return false;
  const groups: readonly (readonly Grapheme[])[] = [
    ['c', 'k', 'q', 'ck'],
    ['ee', 'ea'],
    ['ai', 'ay'],
    ['w', 'wh'],
    ['ow', 'ou'],
  ];
  if (groups.some((group) => group.includes(a) && group.includes(b))) return true;
  return isLetter(a) && isLetter(b) && sameSound(a, b);
}

/**
 * Sound cue for each grapheme slot of a word, aligned 1-to-1 with `graphemesOf(word)`.
 * Returns null for a silent final e so activities can name the letter on hover and skip it when
 * blending.
 */
export function graphemeCuesOfWord(word: string): readonly (SpokenHandle | null)[] {
  const parts = graphemesOf(word);
  const finalE = finalEPatternOfParts(parts);
  const vowelIndex = parts.length - 3;
  const consonantIndex = parts.length - 2;

  return parts.map((part, index) => {
    if (part === 'ow' && LONG_O_OW_WORDS.has(word)) return letterSounds.oa;
    if (finalE !== null) {
      if (index === parts.length - 1 && part === 'e') return null;
      if (index === vowelIndex) {
        if (part === 'u' && FINAL_E_OO_U_WORDS.has(word)) return letterSounds.oo;
        const longVowel = FINAL_E_LONG_VOWELS[part];
        if (longVowel !== undefined) return longVowel;
      }
      if (index === consonantIndex && part === 's' && FINAL_E_VOICED_S.has(word)) return letterSounds.z;
    }
    return graphemeSound(part);
  });
}

/**
 * The spoken cue for a grapheme tile in the context of a word. Silent final e plays its letter
 * name; a tile not in the word falls back to its default sound.
 */
export function graphemeCueForWord(tile: Grapheme, word: string, graphemes: readonly Grapheme[]): SpokenHandle {
  const cues = graphemeCuesOfWord(word);
  const index = graphemes.indexOf(tile);
  if (index !== -1) {
    const cue = cues[index];
    if (cue === null) return letterName('e');
    if (cue !== undefined) return cue;
  }
  return graphemeSound(tile);
}

/**
 * The spoken phonemes of a word in order for blending. Skips silent final e and collapses doubled
 * consonant letters (such as ll in shell) so the word blends cleanly without stuttering.
 */
export function soundsOfWord(word: string): SpokenHandle[] {
  const parts = graphemesOf(word);
  const cues = graphemeCuesOfWord(word);
  const sounds: SpokenHandle[] = [];
  for (let index = 0; index < parts.length; index += 1) {
    const cue = cues[index];
    const part = parts[index];
    if (cue === null || cue === undefined || part === undefined) continue;
    const prevPart = parts[index - 1];
    if (prevPart === part && isLetter(part)) continue;
    sounds.push(cue);
  }
  return sounds;
}

/**
 * Groups each spoken sound of a word with the tile indices it covers (collapsing doubled
 * consonants like `ll` in `bell` onto one sound step so both tiles highlight together).
 */
export function soundStepsOfWord(
  word: string,
): readonly { readonly sound: SpokenHandle; readonly indices: readonly number[] }[] {
  const parts = graphemesOf(word);
  const cues = graphemeCuesOfWord(word);
  const steps: { sound: SpokenHandle; indices: number[] }[] = [];
  for (let index = 0; index < parts.length; index += 1) {
    const cue = cues[index];
    const part = parts[index];
    if (cue === null || cue === undefined || part === undefined) continue;
    const prevPart = parts[index - 1];
    const lastStep = steps.at(-1);
    if (prevPart === part && isLetter(part) && lastStep !== undefined) {
      lastStep.indices.push(index);
      continue;
    }
    steps.push({ sound: cue, indices: [index] });
  }
  return steps;
}
