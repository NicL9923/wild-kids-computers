// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { pressBeforeRender, type KeyPress } from '../../../../activityShell/testing/keys.ts';
import { letterNames } from '../../../../core/strings/shared/index.ts';
import { resetInputKind } from '../../shared/inputKind.ts';
import { isLetter } from '../../shared/keyboardLayout.ts';
import { pointerIsCoarse } from '../../shared/testing/inputKind.ts';
import BigLettersActivity from './BigLettersActivity.tsx';
import {
  generateLevel,
  MAX_SHIFT_DIFFICULTY,
  NEXT_ITEM_MS,
  PUNCTUATION_SIGNS,
  type ShiftItem,
  type ShiftLevel,
  type TypedChar,
} from './level.ts';
import { charSpeech, itemShown } from './speech.ts';
import { strings } from './strings.ts';

afterEach(cleanup);

/** The words step with Shift help, so items have several characters to type. */
const WORDS_DIFFICULTY = 7;

function show(level: ShiftLevel) {
  const fake = createFakeKit();
  const view = render(<BigLettersActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);
  const stage = view.container.querySelector<HTMLElement>('.big-stage');
  if (stage === null) throw new Error('No big letters stage');
  const calls = (kind: 'correct' | 'wrong' | 'hint' | 'round-complete') =>
    fake.calls.filter((call) => call.call === kind);
  return { fake, stage, calls };
}

const pressFor = (char: TypedChar): KeyPress => ({ key: char.char, code: char.code, shiftKey: char.shift });

describe('big letters when keys come faster than the screen draws', () => {
  it('types every character of each fast, correct item with no mistake, and finishes the round', () => {
    const level = generateLevel(5, WORDS_DIFFICULTY, 'band-6-8');
    const { fake, stage, calls } = show(level);
    for (const [index, item] of level.items.entries()) {
      // A trailing extra key lands after the item is whole, before the next one shows.
      pressBeforeRender([...item.chars.map(pressFor), { key: 'q', code: 'KeyQ' }]);
      expect(stage.dataset.typed).toBe(String(item.chars.length));
      expect(calls('correct')).toHaveLength(index + 1);
      act(() => fake.scheduler.advance(NEXT_ITEM_MS));
    }
    expect(calls('wrong')).toEqual([]);
    expect(calls('round-complete')).toHaveLength(1);
  });

  it('counts both other keys at one place and speaks the full capital letter name after the second', () => {
    const level = generateLevel(5, 1, 'band-6-8');
    const { fake, calls } = show(level);
    const want = level.items[0]?.chars[0];
    if (want === undefined) throw new Error('An item has a character');
    const lower = want.char.toLowerCase();
    if (!isLetter(lower)) throw new Error(`Expected a capital letter, got "${want.char}"`);
    expect(charSpeech(want.char)).toEqual([strings.capital, letterNames[lower]]);
    const other = want.code === 'KeyQ' ? { key: 'z', code: 'KeyZ' } : { key: 'q', code: 'KeyQ' };
    pressBeforeRender([other, other]);
    expect(calls('wrong')).toHaveLength(2);
    expect(calls('hint')).toEqual([{ call: 'hint', say: null }]);
    expect(fake.calls.filter((call) => call.call === 'say')).toEqual([
      { call: 'say', ids: [strings.capital.id, letterNames[lower].id] },
    ]);
  });

  it('names parentheses in American English with verb pronunciation for close', () => {
    expect(strings.openBracket.text).toBe('open parenthesis');
    expect(strings.closeBracket.text).toBe('close parenthesis');
    expect(strings.closeBracket.speech).toBe('/klˈOz pɚɹˈɛnθəsˌɪs/');
  });

  it('prints capital letters in upper case and uses "Type this:" for words', () => {
    expect(itemShown({ kind: 'capital', text: 'E' }).map((handle) => handle.text)).toEqual(['capital', 'E']);
    expect(strings.type.text).toBe('Type this:');
  });
});

/** Every item some round asks, at every difficulty. */
function everyItem(): ShiftItem[] {
  const items = new Map<string, ShiftItem>();
  for (let difficulty = 1; difficulty <= MAX_SHIFT_DIFFICULTY; difficulty += 1) {
    for (let seed = 0; seed < 1000; seed += 1) {
      for (const item of generateLevel(seed, difficulty, 'band-6-8').items) items.set(item.text, item);
    }
  }
  return [...items.values()];
}

describe('big letters on the screen keyboard', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetInputKind();
  });

  it('types every item a round can ask, on the keys it shows', () => {
    pointerIsCoarse();
    const items = everyItem();
    const texts = items.map((item) => item.text);
    expect(texts).toEqual(expect.arrayContaining(Object.keys(PUNCTUATION_SIGNS)));
    const stuck: string[] = [];
    for (const item of items) {
      // A round of this item alone, so no other item can bring out the keys it needs.
      const { stage, calls } = show({ items: [item], help: 'none' });
      for (const char of item.chars) {
        const key = stage.querySelector(`.screen-key[data-key="${char.code}"]`);
        const shift = stage.querySelector('.screen-key[data-key="ShiftLeft"]');
        if (key === null || shift === null) break;
        if (char.shift) fireEvent.click(shift);
        fireEvent.click(key);
      }
      if (calls('correct').length !== 1) stuck.push(item.text);
      cleanup();
    }
    expect(stuck).toEqual([]);
  });

  it.each([
    { pool: 'capitals only', difficulty: 1, row: false },
    { pool: 'number signs', difficulty: 3, row: true },
  ])('has the number row only when a round of $pool types from it', ({ difficulty, row }) => {
    pointerIsCoarse();
    const level = generateLevel(5, difficulty, 'band-6-8');
    expect(level.items.some((item) => item.chars.some((char) => char.code.startsWith('Digit')))).toBe(row);
    const { stage } = show(level);
    expect(stage.querySelector('.screen-key[data-key="Digit1"]') !== null).toBe(row);
  });
});
