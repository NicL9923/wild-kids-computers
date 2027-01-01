import { describe, expect, it } from 'vitest';
import { soundsOfWord } from '../../reading/phonics.ts';
import { wordHandle } from './strings.ts';
import { ALL_WORDS, HOMOPHONES, SOUNDABLE_WORDS, TRICKY_PARTS } from './words.ts';

describe('the sight word lists', () => {
  it('have 131 unique words with no duplicates', () => {
    expect(ALL_WORDS).toHaveLength(131);
    expect(new Set(ALL_WORDS).size).toBe(131);
  });

  it('explain every word either by phonics sounds or by marked tricky parts, never letter names', () => {
    const problems: string[] = [];
    for (const word of ALL_WORDS) {
      const soundable = SOUNDABLE_WORDS.has(word);
      const tricky = TRICKY_PARTS[word];
      if (soundable === (tricky !== undefined)) {
        problems.push(`${word}: soundable=${String(soundable)}`);
      }
      if (soundable && soundsOfWord(word.toLowerCase()).length === 0) {
        problems.push(`${word}: no phonics sounds`);
      }
      if (tricky !== undefined) {
        if (tricky.length === 0) problems.push(`${word}: empty tricky indices`);
        for (const index of tricky) {
          if (index < 0 || index >= word.length) problems.push(`${word}[${String(index)}]: out of bounds`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('give every word its own spoken string that says just the word', () => {
    for (const word of ALL_WORDS) {
      expect(wordHandle(word).text, word).toBe(word);
      expect(wordHandle(word).id, word).toBe(`sight-words.word-${word}`);
    }
  });

  it('list only words that are in the lists as homophones', () => {
    for (const group of HOMOPHONES) {
      expect(group.length).toBeGreaterThanOrEqual(2);
      for (const word of group) expect(ALL_WORDS).toContain(word);
    }
  });

  it('rejects a word the lists do not have', () => {
    // @ts-expect-error -- "zebra" is not a sight word; the guard catches a list typo at runtime.
    expect(() => wordHandle('zebra')).toThrow('No spoken string for "zebra".');
  });

  it('leave out "a", which a voice says like the letter name', () => {
    expect(ALL_WORDS).not.toContain('a');
  });
});
