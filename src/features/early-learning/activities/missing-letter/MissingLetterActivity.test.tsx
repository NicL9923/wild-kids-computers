// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { strings as emojiNames } from '../../../../core/strings/shared/emoji.ts';
import { soundsOfWord } from '../../reading/phonics.ts';
import { generateLevel, MAX_DIFFICULTY, type MissingLetterLevel } from './level.ts';
import MissingLetterActivity from './MissingLetterActivity.tsx';
import { strings } from './strings.ts';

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
  const { container } = render(<MissingLetterActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);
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
  it('sounds out every word sound by sound including digraphs and collapses doubled consonants', () => {
    const digraphWords: string[] = [];
    for (const level of everyWord()) {
      const wordText = emojiNames[level.word].text;
      const digraph = /sh|ch|th|ck/.test(wordText);
      if (digraph) digraphWords.push(level.word);
      const spelled = soundsOfWord(wordText).map((sound) => sound.id);
      const spoken = explained(level);
      expect(spoken.join(' '), level.word).toContain([...spelled, emojiNames[level.word].id].join(' '));
    }
    // Doubled consonants like ll in bell or ss in dress must never be sounded twice in a row.
    const doubled = everyWord().filter(
      (level) => level.word === 'bell' || level.word === 'shell' || level.word === 'dress',
    );
    for (const level of doubled) {
      const lastSound = soundsOfWord(emojiNames[level.word].text).at(-1)?.id;
      expect(explained(level).filter((id) => id === lastSound).length, level.word).toBe(1);
    }
    expect(digraphWords).toContain('ship');
    expect(digraphWords).toContain('chick');
  });

  it('asks which tile is missing for a digraph blank and which letter is missing for a single letter', () => {
    const digraphLevel = generateLevel(3, 8, 'band-6-8');
    expect(digraphLevel.word).toBe('shrimp');
    expect(digraphLevel.answer).toBe('sh');
    const fakeDigraph = createFakeKit();
    render(<MissingLetterActivity level={digraphLevel} band={asLookBand('band-6-8')} kit={fakeDigraph.kit} />);
    const digraphInst = fakeDigraph.calls.find((call) => call.call === 'instruction');
    expect(digraphInst?.ids[0]).toBe(strings.tileInstruction.id);
    cleanup();

    const singleLevel = generateLevel(0, 1, 'band-6-8');
    expect(singleLevel.answer.length).toBe(1);
    const fakeSingle = createFakeKit();
    render(<MissingLetterActivity level={singleLevel} band={asLookBand('band-6-8')} kit={fakeSingle.kit} />);
    const singleInst = fakeSingle.calls.find((call) => call.call === 'instruction');
    expect(singleInst?.ids[0]).toBe(strings.instruction.id);
  });
});
