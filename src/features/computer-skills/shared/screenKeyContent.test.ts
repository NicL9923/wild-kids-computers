import { describe, expect, it } from 'vitest';
import { SENTENCES } from '../activities/fix-the-sentence/level.ts';
import { ALL_LETTERS } from '../activities/find-the-key/level.ts';
import { DICTATION_SENTENCES, DICTATION_WORDS, LONG_WORDS, SHORT_WORDS } from '../activities/type-the-word/level.ts';
import { LESSONS } from '../activities/typing-course/lessons.ts';
import { screenKeysType, type ScreenKeySet } from './ScreenKeyboard.tsx';

/** Everything a game asks a child to type, against the set of screen keys it shows. */
const ASKED: readonly (readonly [game: string, keys: ScreenKeySet, texts: readonly string[]])[] = [
  ['find the key', 'letters', ALL_LETTERS],
  ['number row', 'numbers', ['0123456789']],
  ['type the word', 'letters', [...SHORT_WORDS, ...LONG_WORDS, ...DICTATION_WORDS]],
  ['type the word (sentences)', 'typing', DICTATION_SENTENCES.map((s) => s.text)],
  [
    'typing course',
    'typing',
    LESSONS.filter((lesson) => !/[0-9!]/.test(lesson.lines.join(''))).flatMap((lesson) => lesson.lines),
  ],
  ['typing course (digits and !)', 'full', LESSONS.flatMap((lesson) => lesson.lines)],
  ['fix the sentence', 'edit', SENTENCES.flatMap((sentence) => [sentence.text, ...sentence.swap])],
];

describe('the screen keys of a typing game', () => {
  it.each(ASKED)('%s: types everything it asks for', (_game, keys, texts) => {
    const chars = [...new Set(texts.join(''))];
    expect(chars.length).toBeGreaterThan(0);
    expect(chars.filter((char) => !screenKeysType(keys, char))).toEqual([]);
  });
});
