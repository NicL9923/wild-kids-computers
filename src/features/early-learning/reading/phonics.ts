import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { strings as letterSounds } from '../../../core/strings/shared/letterSounds.ts';
import { isLetter, letterName, sameSound, type Letter } from './alphabet.ts';

/**
 * Shared phonics chunks for reading activities: consonant digraphs, vowel teams, and silent-e
 * words. Pure data and lookups with no React imports, so level generators and Playwright can use it.
 */

export const DIGRAPHS = ['sh', 'ch', 'th', 'ck'] as const;
export const VOWEL_TEAMS = ['ai', 'ee', 'ea', 'oa', 'oo'] as const;

export type Digraph = (typeof DIGRAPHS)[number];
export type VowelTeam = (typeof VOWEL_TEAMS)[number];
export type Grapheme = Letter | Digraph | VowelTeam;

export function isDigraph(value: string): value is Digraph {
  return (DIGRAPHS as readonly string[]).includes(value);
}

export function isVowelTeam(value: string): value is VowelTeam {
  return (VOWEL_TEAMS as readonly string[]).includes(value);
}

export function isGrapheme(value: string): value is Grapheme {
  return isLetter(value) || isDigraph(value) || isVowelTeam(value);
}

/**
 * Final-e words whose single interior vowel says its long name and whose final e is silent.
 * Voiced s words (rose, nose) map s to the z sound when sounded out.
 */
const FINAL_E_LONG_VOWELS: Readonly<Record<string, SpokenHandle>> = {
  a: letterSounds.ai,
  i: letterSounds.longI,
  o: letterSounds.oa,
};

const FINAL_E_VOICED_S = new Set(['rose', 'nose']);

/** Splits a lowercase ASCII word into graphemes, grouping digraphs and vowel teams. */
export function graphemesOf(word: string): Grapheme[] {
  const result: Grapheme[] = [];
  let index = 0;
  while (index < word.length) {
    const pair = word.slice(index, index + 2);
    if (isDigraph(pair) || isVowelTeam(pair)) {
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

/** The spoken sound for a single letter, consonant digraph, or vowel team. ck reuses k, ea reuses ee. */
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
    case 'ai':
      return letterSounds.ai;
    case 'ee':
    case 'ea':
      return letterSounds.ee;
    case 'oa':
      return letterSounds.oa;
    case 'oo':
      return letterSounds.oo;
  }
}

/** True for graphemes that say the exact same sound, so two never compete as choices or spares. */
export function sameGraphemeSound(a: Grapheme, b: Grapheme): boolean {
  if (a === b) return false;
  const kGroup: readonly Grapheme[] = ['c', 'k', 'q', 'ck'];
  if (kGroup.includes(a) && kGroup.includes(b)) return true;
  const longEGroup: readonly Grapheme[] = ['ee', 'ea'];
  if (longEGroup.includes(a) && longEGroup.includes(b)) return true;
  return isLetter(a) && isLetter(b) && sameSound(a, b);
}

/** True when a word follows the final-e (CVCe / CCVCe) pattern handled by this table. */
function isFinalEWord(word: string): boolean {
  return /^[a-z]+[aio][bcdfghjklmnpqrstvwxyz]e$/.test(word);
}

/**
 * Sound cue for each grapheme slot of a word, aligned 1-to-1 with `graphemesOf(word)`.
 * Returns null for a silent final e so activities can name the letter on hover and skip it when
 * blending.
 */
export function graphemeCuesOfWord(word: string): readonly (SpokenHandle | null)[] {
  const parts = graphemesOf(word);
  if (!isFinalEWord(word)) return parts.map(graphemeSound);
  const vowelIndex = parts.length - 3;
  const consonantIndex = parts.length - 2;
  const vowel = parts[vowelIndex];
  const longVowel = vowel === undefined ? undefined : FINAL_E_LONG_VOWELS[vowel];
  return parts.map((part, index) => {
    if (index === parts.length - 1 && part === 'e') return null;
    if (index === vowelIndex && longVowel !== undefined) return longVowel;
    if (index === consonantIndex && part === 's' && FINAL_E_VOICED_S.has(word)) return letterSounds.z;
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
