import { describe, expect, it } from 'vitest';
import { strings as emojiNames } from '../../../../core/strings/shared/emoji.ts';
import { FINAL_E_WORDS, LONGER_WORDS, SHORT_WORDS, VOWEL_TEAM_WORDS } from './words.ts';

describe('the build the word lists', () => {
  const all = [...SHORT_WORDS, ...LONGER_WORDS, ...FINAL_E_WORDS, ...VOWEL_TEAM_WORDS];

  it('have no word twice', () => {
    expect(new Set(all).size).toBe(all.length);
  });

  it('use pictures whose spoken name is the plain lowercase word to spell', () => {
    for (const word of all) {
      expect(emojiNames[word].kind, word).toBe('spoken');
      expect(emojiNames[word].text, word).toMatch(/^[a-z]+$/);
    }
  });

  it('keep the short list to three letters and the longer list to four to six', () => {
    for (const word of SHORT_WORDS) expect(emojiNames[word].text, word).toHaveLength(3);
    for (const word of LONGER_WORDS) {
      expect(emojiNames[word].text.length, word).toBeGreaterThanOrEqual(4);
      expect(emojiNames[word].text.length, word).toBeLessThanOrEqual(6);
    }
  });

  it('keep short and longer lists free of silent e and vowel pairs', () => {
    for (const word of [...SHORT_WORDS, ...LONGER_WORDS]) {
      expect(emojiNames[word].text, word).not.toMatch(/[aeiou]{2}|[^aeiou]e$/);
    }
  });

  it('keep final-e and vowel-team lists true to their patterns', () => {
    for (const word of FINAL_E_WORDS) {
      expect(emojiNames[word].text, word).toMatch(/^[a-z]+[aio][bcdfghjklmnpqrstvwxyz]e$/);
    }
    for (const word of VOWEL_TEAM_WORDS) {
      expect(emojiNames[word].text, word).toMatch(/ai|ee|ea|oa|oo/);
    }
  });
});
