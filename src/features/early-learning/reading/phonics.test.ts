import { describe, expect, it } from 'vitest';
import { strings as letterSounds } from '../../../core/strings/shared/letterSounds.ts';
import {
  graphemeCuesOfWord,
  graphemeSound,
  graphemesOf,
  isWordDecodableAtStep,
  LEARNED_EXCEPTIONS,
  lettersThroughStep,
  MAX_PHONICS_STEP,
  PHONICS_STEPS,
  sameGraphemeSound,
  soundsOfWord,
  soundStepsOfWord,
  stepRequiredForWord,
  untaughtSpellingsInWord,
  untaughtWordsInText,
} from './phonics.ts';
import { strings as phonicsSounds } from './strings.ts';

describe('shared phonics table', () => {
  it('adds 3 to 5 unique spellings at every step and reaches all 26 letters by step 7', () => {
    const seen = new Set<string>();
    for (const [index, entry] of PHONICS_STEPS.entries()) {
      expect(entry.step).toBe(index + 1);
      expect(entry.spellings.length, entry.id).toBeGreaterThanOrEqual(3);
      expect(entry.spellings.length, entry.id).toBeLessThanOrEqual(5);
      for (const spelling of entry.spellings) {
        expect(seen.has(spelling), `duplicate ${spelling}`).toBe(false);
        seen.add(spelling);
      }
    }
    expect(lettersThroughStep(2)).toEqual(['m', 's', 'a', 't', 'p', 'i', 'n', 'd']);
    expect(lettersThroughStep(7)).toHaveLength(26);
    expect(new Set(lettersThroughStep(7)).size).toBe(26);
  });

  it('rejects any word that uses a spelling not yet taught', () => {
    // Step 1: only m, s, a, t.
    expect(isWordDecodableAtStep('mat', 1)).toBe(true);
    expect(isWordDecodableAtStep('sat', 1)).toBe(true);
    expect(isWordDecodableAtStep('map', 1)).toBe(false);
    expect(untaughtSpellingsInWord('map', 1)).toEqual(['p']);

    // Step 2 adds p, i, n, d.
    expect(isWordDecodableAtStep('map', 2)).toBe(true);
    expect(isWordDecodableAtStep('pin', 2)).toBe(true);
    expect(isWordDecodableAtStep('cat', 2)).toBe(false);

    // Step 7 has all 26 single letters, but not digraphs, final-e, vowel teams, or r-controlled.
    expect(isWordDecodableAtStep('fox', 7)).toBe(true);
    expect(isWordDecodableAtStep('ship', 7)).toBe(false);
    expect(untaughtSpellingsInWord('ship', 7)).toEqual(['sh']);
    expect(isWordDecodableAtStep('under', 7)).toBe(false);
    expect(untaughtSpellingsInWord('under', 7)).toEqual(['er']);
    expect(isWordDecodableAtStep('goat', 7)).toBe(false);
    expect(untaughtSpellingsInWord('goat', 7)).toEqual(['oa']);
    expect(isWordDecodableAtStep('owl', 7)).toBe(false);
    expect(untaughtSpellingsInWord('owl', 7)).toEqual(['ow']);

    // Untaught multi-letter spellings like `air` in `chair` or `ph` in `phone` are always rejected.
    expect(isWordDecodableAtStep('chair', MAX_PHONICS_STEP)).toBe(false);
    expect(untaughtSpellingsInWord('chair', MAX_PHONICS_STEP)).toEqual(['air']);
    expect(isWordDecodableAtStep('phone', MAX_PHONICS_STEP)).toBe(false);
    expect(stepRequiredForWord('chair')).toBeNull();

    // Steps 8 through 13 unlock each spelling group in order.
    expect(stepRequiredForWord('ship')).toBe(8);
    expect(stepRequiredForWord('bike')).toBe(9);
    expect(stepRequiredForWord('flute')).toBe(9);
    expect(stepRequiredForWord('goat')).toBe(10);
    expect(stepRequiredForWord('ring')).toBe(11);
    expect(stepRequiredForWord('night')).toBe(11);
    expect(stepRequiredForWord('owl')).toBe(12);
    expect(stepRequiredForWord('coin')).toBe(12);
    expect(stepRequiredForWord('star')).toBe(13);
    expect(stepRequiredForWord('under')).toBe(13);
  });

  it('validates whole sentences against a phonics step plus learned exceptions', () => {
    expect(untaughtWordsInText('The cat is on the bed.', 7, LEARNED_EXCEPTIONS)).toEqual([]);
    expect(untaughtWordsInText('The cat is under the bed.', 7, LEARNED_EXCEPTIONS)).toEqual([
      { word: 'under', untaught: ['er'] },
    ]);
    expect(untaughtWordsInText('The owl is on the chair.', 8, LEARNED_EXCEPTIONS)).toEqual([
      { word: 'owl', untaught: ['ow'] },
      { word: 'chair', untaught: ['air'] },
    ]);
  });
});

describe('phonics graphemes', () => {
  it('groups consonant digraphs, vowel teams, trigraphs, and r-controlled pairs into single tiles', () => {
    expect(graphemesOf('ship')).toEqual(['sh', 'i', 'p']);
    expect(graphemesOf('chick')).toEqual(['ch', 'i', 'ck']);
    expect(graphemesOf('sloth')).toEqual(['s', 'l', 'o', 'th']);
    expect(graphemesOf('socks')).toEqual(['s', 'o', 'ck', 's']);
    expect(graphemesOf('bee')).toEqual(['b', 'ee']);
    expect(graphemesOf('leaf')).toEqual(['l', 'ea', 'f']);
    expect(graphemesOf('snail')).toEqual(['s', 'n', 'ai', 'l']);
    expect(graphemesOf('boat')).toEqual(['b', 'oa', 't']);
    expect(graphemesOf('spoon')).toEqual(['s', 'p', 'oo', 'n']);
    expect(graphemesOf('ring')).toEqual(['r', 'i', 'ng']);
    expect(graphemesOf('whale')).toEqual(['wh', 'a', 'l', 'e']);
    expect(graphemesOf('tray')).toEqual(['t', 'r', 'ay']);
    expect(graphemesOf('night')).toEqual(['n', 'igh', 't']);
    expect(graphemesOf('cloud')).toEqual(['c', 'l', 'ou', 'd']);
    expect(graphemesOf('coin')).toEqual(['c', 'oi', 'n']);
    expect(graphemesOf('barn')).toEqual(['b', 'ar', 'n']);
    expect(graphemesOf('corn')).toEqual(['c', 'or', 'n']);
    expect(graphemesOf('fern')).toEqual(['f', 'er', 'n']);
  });

  it('maps digraphs, vowel teams, and r-controlled pairs to their shared sound clips', () => {
    expect(graphemeSound('sh')).toBe(letterSounds.sh);
    expect(graphemeSound('ch')).toBe(letterSounds.ch);
    expect(graphemeSound('th')).toBe(letterSounds.th);
    expect(graphemeSound('ck')).toBe(letterSounds.k);
    expect(graphemeSound('ng')).toBe(phonicsSounds.ng);
    expect(graphemeSound('wh')).toBe(letterSounds.w);
    expect(graphemeSound('ea')).toBe(letterSounds.ee);
    expect(graphemeSound('ee')).toBe(letterSounds.ee);
    expect(graphemeSound('ai')).toBe(letterSounds.ai);
    expect(graphemeSound('ay')).toBe(letterSounds.ai);
    expect(graphemeSound('igh')).toBe(letterSounds.longI);
    expect(graphemeSound('oa')).toBe(letterSounds.oa);
    expect(graphemeSound('oo')).toBe(letterSounds.oo);
    expect(graphemeSound('ou')).toBe(phonicsSounds.ou);
    expect(graphemeSound('ow')).toBe(phonicsSounds.ou);
    expect(graphemeSound('oi')).toBe(phonicsSounds.oi);
    expect(graphemeSound('ar')).toBe(phonicsSounds.ar);
    expect(graphemeSound('or')).toBe(phonicsSounds.or);
    expect(graphemeSound('er')).toBe(phonicsSounds.er);
  });

  it('treats same-sound graphemes as clashes', () => {
    expect(sameGraphemeSound('ck', 'k')).toBe(true);
    expect(sameGraphemeSound('ck', 'c')).toBe(true);
    expect(sameGraphemeSound('ck', 'q')).toBe(true);
    expect(sameGraphemeSound('ee', 'ea')).toBe(true);
    expect(sameGraphemeSound('ai', 'ay')).toBe(true);
    expect(sameGraphemeSound('w', 'wh')).toBe(true);
    expect(sameGraphemeSound('ow', 'ou')).toBe(true);
    expect(sameGraphemeSound('sh', 'ch')).toBe(false);
    expect(sameGraphemeSound('ck', 'ck')).toBe(false);
  });

  it('sounds out final-e words, long-o ow words, and skips silent e', () => {
    expect(graphemeCuesOfWord('bike')).toEqual([letterSounds.b, letterSounds.longI, letterSounds.k, null]);
    expect(soundsOfWord('bike')).toEqual([letterSounds.b, letterSounds.longI, letterSounds.k]);
    expect(soundsOfWord('plate')).toEqual([letterSounds.p, letterSounds.l, letterSounds.ai, letterSounds.t]);
    expect(soundsOfWord('rose')).toEqual([letterSounds.r, letterSounds.oa, letterSounds.z]);
    expect(soundsOfWord('nose')).toEqual([letterSounds.n, letterSounds.oa, letterSounds.z]);
    expect(soundsOfWord('flute')).toEqual([letterSounds.f, letterSounds.l, letterSounds.oo, letterSounds.t]);
    expect(soundsOfWord('snow')).toEqual([letterSounds.s, letterSounds.n, letterSounds.oa]);
    expect(soundsOfWord('owl')).toEqual([phonicsSounds.ou, letterSounds.l]);
  });

  it('collapses doubled consonants when blending and maps both tile indices in soundStepsOfWord', () => {
    expect(soundsOfWord('shell')).toEqual([letterSounds.sh, letterSounds.e, letterSounds.l]);
    expect(soundsOfWord('bell')).toEqual([letterSounds.b, letterSounds.e, letterSounds.l]);
    expect(soundsOfWord('moon')).toEqual([letterSounds.m, letterSounds.oo, letterSounds.n]);
    expect(soundStepsOfWord('bell')).toEqual([
      { sound: letterSounds.b, indices: [0] },
      { sound: letterSounds.e, indices: [1] },
      { sound: letterSounds.l, indices: [2, 3] },
    ]);
  });

  it('rejects non-lowercase characters', () => {
    expect(() => graphemesOf('Ship')).toThrow(/not a lowercase letter/);
  });
});
