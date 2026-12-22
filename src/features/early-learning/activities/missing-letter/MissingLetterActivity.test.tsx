// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { strings as emojiNames } from '../../../../core/strings/shared/emoji.ts';
import { letterName, letterSound } from '../../reading/alphabet.ts';
import { generateLevel, MAX_DIFFICULTY, type MissingLetterLevel } from './level.ts';
import MissingLetterActivity from './MissingLetterActivity.tsx';

afterEach(cleanup);

/** A level for each word some round asks. */
function everyWord(): MissingLetterLevel[] {
  const words = new Map<string, MissingLetterLevel>();
  for (let difficulty = 1; difficulty <= MAX_DIFFICULTY; difficulty += 1) {
    for (let seed = 0; seed < 500; seed += 1) {
      const level = generateLevel(seed, difficulty, 'band-6-8');
      words.set(level.word, level);
    }
  }
  return [...words.values()];
}

/** What is said as the word is explained, after two wrong tries. */
function explained(level: MissingLetterLevel): string[] {
  const fake = createFakeKit();
  const { container } = render(<MissingLetterActivity level={level} band='band-6-8' kit={fake.kit} />);
  const wrong = [...container.querySelectorAll<HTMLButtonElement>('[data-tried]')].filter(
    (button) => button.dataset['choice'] !== level.answer,
  );
  for (const button of wrong.slice(0, 1)) fireEvent.click(button);
  act(() => fake.scheduler.advance(60_000));
  const before = fake.calls.length;
  for (const button of wrong.slice(1, 2)) fireEvent.click(button);
  act(() => fake.scheduler.advance(60_000));
  cleanup();
  return fake.calls.slice(before).flatMap((call) => (call.call === 'say' ? call.ids : []));
}

describe('sounding a word out', () => {
  it('spells a word with sh, ch, th, or ck by letter names, and sounds out the rest', () => {
    const digraphWords: string[] = [];
    for (const level of everyWord()) {
      const digraph = /sh|ch|th|ck/.test(emojiNames[level.word].text);
      if (digraph) digraphWords.push(level.word);
      const cue = digraph ? letterName : letterSound;
      const spelled = level.letters.map((letter) => cue(letter).id);
      expect(explained(level).join(' '), level.word).toContain([...spelled, emojiNames[level.word].id].join(' '));
    }
    expect(digraphWords).toContain('ship');
    expect(digraphWords).toContain('chick');
  });
});
