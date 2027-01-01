// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { pressBeforeRender } from '../../../../activityShell/testing/keys.ts';
import { resetInputKind } from '../../shared/inputKind.ts';
import { pointerIsCoarse } from '../../shared/testing/inputKind.ts';
import { RUSSIAN } from '../../shared/testing/layouts.ts';
import { tapChar, tapKey } from '../../shared/testing/screenKeys.ts';
import FixTheSentenceActivity from './FixTheSentenceActivity.tsx';
import { differingRange, generateLevel, MAX_FIX_DIFFICULTY } from './level.ts';
import { strings } from './strings.ts';

beforeEach(resetInputKind);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('fix the sentence when keys come faster than the screen draws', () => {
  it('counts both changes that take the text further away, and helps after the second', () => {
    const level = generateLevel(3, 1, 'band-6-8');
    const fake = createFakeKit();
    render(<FixTheSentenceActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);
    // The field has focus from the start. Two stray letters each move the text further away.
    pressBeforeRender(['q', 'q']);
    expect(fake.calls.filter((call) => call.call === 'wrong')).toHaveLength(2);
    expect(fake.calls.filter((call) => call.call === 'hint')).toHaveLength(1);
  });
});

const field = () => screen.getByRole<HTMLInputElement>('textbox');

describe('fix the sentence with a finger on a tablet', () => {
  const levels = Array.from({ length: MAX_FIX_DIFFICULTY }, (_, index) =>
    [1, 2, 3, 4, 5, 6].map((seed) => ({ difficulty: index + 1, seed })),
  ).flat();

  it.each(levels)(
    'can be fixed with the keys on screen: difficulty $difficulty, seed $seed',
    ({ difficulty, seed }) => {
      pointerIsCoarse();
      const level = generateLevel(seed, difficulty, 'band-6-8');
      const fake = createFakeKit();
      render(<FixTheSentenceActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);
      const range = differingRange(level.start, level.target);
      if (range === null) throw new Error('A level starts with a slip');
      const replacement = level.target.slice(range.start, range.end + level.target.length - level.start.length);
      const moves = range.end - level.caret;
      for (let step = 0; step < Math.abs(moves); step += 1) act(() => tapKey(moves > 0 ? 'ArrowRight' : 'ArrowLeft'));
      for (let step = range.start; step < range.end; step += 1) act(() => tapKey('Backspace'));
      for (const char of replacement) act(() => tapChar(char));
      expect(field().value).toBe(level.target);
      expect(document.querySelector('.fix-stage')?.getAttribute('data-fixed')).toBe('true');
    },
  );

  it('lights the keys that help on the keyboard to tap', () => {
    pointerIsCoarse();
    const level = generateLevel(3, 1, 'band-6-8');
    render(<FixTheSentenceActivity level={level} band={asLookBand('band-6-8')} kit={createFakeKit().kit} />);
    const marked = [...document.querySelectorAll('.screen-keys [data-mark="target"]')];
    expect(marked.map((key) => key.getAttribute('data-key'))).toEqual(['Backspace']);
  });

  it('gives the tip that says to tap', () => {
    pointerIsCoarse();
    const level = generateLevel(3, 1, 'band-6-8');
    const fake = createFakeKit();
    render(<FixTheSentenceActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);
    const said = fake.calls.find((call) => call.call === 'instruction');
    expect(said?.ids).toContain(strings.tipBackspaceTouch.id);
  });

  it('types the letters of the sentence on a keyboard for another script', () => {
    const level = generateLevel(3, 1, 'band-6-8');
    render(<FixTheSentenceActivity level={level} band={asLookBand('band-6-8')} kit={createFakeKit().kit} />);
    const before = field().value;
    const press = RUSSIAN.pressFor('ф');
    if (press === null) throw new Error('Russian types ф');
    fireEvent.keyDown(field(), press);
    expect(field().value).toBe(before.slice(0, level.caret) + 'a' + before.slice(level.caret));
  });
});
