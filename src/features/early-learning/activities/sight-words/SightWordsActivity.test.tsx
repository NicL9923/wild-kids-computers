// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { letterName, letterSound } from '../../reading/alphabet.ts';
import type { SightWordsLevel } from './level.ts';
import SightWordsActivity from './SightWordsActivity.tsx';
import { strings, wordHandle } from './strings.ts';
import { ALL_WORDS, TRICKY_PARTS, type SightWord } from './words.ts';

afterEach(cleanup);

function makeLevel(answer: SightWord, wrong: SightWord[]): SightWordsLevel {
  return { answer, choices: [answer, ...wrong] };
}

function triggerHint(wrongWords: SightWord[]): void {
  for (const word of wrongWords) {
    fireEvent.click(screen.getByRole('button', { name: word }));
  }
}

describe('SightWordsActivity explanations', () => {
  it('keeps all 131 unique words across the pattern-grouped lists', () => {
    expect(ALL_WORDS).toHaveLength(131);
    expect(new Set(ALL_WORDS).size).toBe(131);
    for (const word of [
      'said',
      'was',
      'the',
      'to',
      'you',
      'come',
      'one',
      'two',
      'are',
      'have',
      'they',
      'what',
      'where',
    ] as const) {
      expect(TRICKY_PARTS[word], word).toBeDefined();
    }
  });

  it('sounds out regular words with letter sounds instead of letter names', () => {
    const fake = createFakeKit();
    render(
      <SightWordsActivity
        level={makeLevel('can', ['up', 'big', 'run'])}
        band={asLookBand('band-6-8')}
        kit={fake.kit}
      />,
    );
    triggerHint(['big', 'run']);
    const sayCalls = fake.calls.filter((call) => call.call === 'say');
    expect(sayCalls.at(-1)?.ids).toEqual([
      expect.stringContaining('hereItIs'),
      letterSound('c').id,
      letterSound('a').id,
      letterSound('n').id,
      wordHandle('can').id,
    ]);
  });

  it('underlines tricky letters and says the tricky-part line for irregular words', () => {
    const fake = createFakeKit();
    const { container } = render(
      <SightWordsActivity
        level={makeLevel('said', ['big', 'run', 'up'])}
        band={asLookBand('band-6-8')}
        kit={fake.kit}
      />,
    );
    triggerHint(['big', 'run']);
    const tricky = [...container.querySelectorAll('[data-tricky="true"]')].map((node) => node.textContent);
    expect(tricky).toEqual(['a', 'i']);
    const sayCalls = fake.calls.filter((call) => call.call === 'say');
    expect(sayCalls.at(-1)?.ids).toContain(strings.trickyPart.id);
    expect(sayCalls.at(-1)?.ids).toContain(wordHandle('said').id);
  });

  it('still spells other words by letter name', () => {
    const fake = createFakeKit();
    render(
      <SightWordsActivity
        level={makeLevel('blue', ['big', 'run', 'up'])}
        band={asLookBand('band-6-8')}
        kit={fake.kit}
      />,
    );
    triggerHint(['big', 'run']);
    const sayCalls = fake.calls.filter((call) => call.call === 'say');
    expect(sayCalls.at(-1)?.ids).toContain(letterName('b').id);
  });
});
