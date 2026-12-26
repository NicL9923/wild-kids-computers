import { describe, expect, it } from 'vitest';
import { strings as letterSounds } from '../../../core/strings/shared/letterSounds.ts';
import { graphemeCuesOfWord, graphemeSound, graphemesOf, sameGraphemeSound, soundsOfWord } from './phonics.ts';

describe('phonics graphemes', () => {
  it('groups consonant digraphs and vowel teams into single tiles', () => {
    expect(graphemesOf('ship')).toEqual(['sh', 'i', 'p']);
    expect(graphemesOf('chick')).toEqual(['ch', 'i', 'ck']);
    expect(graphemesOf('sloth')).toEqual(['s', 'l', 'o', 'th']);
    expect(graphemesOf('socks')).toEqual(['s', 'o', 'ck', 's']);
    expect(graphemesOf('bee')).toEqual(['b', 'ee']);
    expect(graphemesOf('leaf')).toEqual(['l', 'ea', 'f']);
    expect(graphemesOf('snail')).toEqual(['s', 'n', 'ai', 'l']);
    expect(graphemesOf('boat')).toEqual(['b', 'oa', 't']);
    expect(graphemesOf('spoon')).toEqual(['s', 'p', 'oo', 'n']);
  });

  it('maps digraphs and vowel teams to the shared sound clips', () => {
    expect(graphemeSound('sh')).toBe(letterSounds.sh);
    expect(graphemeSound('ch')).toBe(letterSounds.ch);
    expect(graphemeSound('th')).toBe(letterSounds.th);
    expect(graphemeSound('ck')).toBe(letterSounds.k);
    expect(graphemeSound('ea')).toBe(letterSounds.ee);
    expect(graphemeSound('ee')).toBe(letterSounds.ee);
    expect(graphemeSound('ai')).toBe(letterSounds.ai);
    expect(graphemeSound('oa')).toBe(letterSounds.oa);
    expect(graphemeSound('oo')).toBe(letterSounds.oo);
  });

  it('treats ck with c/k/q and ee with ea as the same sound', () => {
    expect(sameGraphemeSound('ck', 'k')).toBe(true);
    expect(sameGraphemeSound('ck', 'c')).toBe(true);
    expect(sameGraphemeSound('ck', 'q')).toBe(true);
    expect(sameGraphemeSound('ee', 'ea')).toBe(true);
    expect(sameGraphemeSound('sh', 'ch')).toBe(false);
    expect(sameGraphemeSound('ck', 'ck')).toBe(false);
  });

  it('sounds out final-e words with long vowels, voiced s in rose/nose, and skips silent e', () => {
    expect(graphemeCuesOfWord('bike')).toEqual([letterSounds.b, letterSounds.longI, letterSounds.k, null]);
    expect(soundsOfWord('bike')).toEqual([letterSounds.b, letterSounds.longI, letterSounds.k]);
    expect(soundsOfWord('plate')).toEqual([letterSounds.p, letterSounds.l, letterSounds.ai, letterSounds.t]);
    expect(soundsOfWord('rose')).toEqual([letterSounds.r, letterSounds.oa, letterSounds.z]);
    expect(soundsOfWord('nose')).toEqual([letterSounds.n, letterSounds.oa, letterSounds.z]);
  });

  it('collapses doubled consonants when blending while keeping vowel teams', () => {
    expect(soundsOfWord('shell')).toEqual([letterSounds.sh, letterSounds.e, letterSounds.l]);
    expect(soundsOfWord('bell')).toEqual([letterSounds.b, letterSounds.e, letterSounds.l]);
    expect(soundsOfWord('moon')).toEqual([letterSounds.m, letterSounds.oo, letterSounds.n]);
  });

  it('rejects non-lowercase characters', () => {
    expect(() => graphemesOf('Ship')).toThrow(/not a lowercase letter/);
  });
});
