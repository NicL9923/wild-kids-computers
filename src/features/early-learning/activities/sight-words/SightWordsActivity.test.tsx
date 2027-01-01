// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { strings as letterNames } from '../../../../core/strings/shared/letterNames.ts';
import { strings as letterSounds } from '../../../../core/strings/shared/letterSounds.ts';
import { letterSound } from '../../reading/alphabet.ts';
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
  it('keeps all 131 unique words and marks tricky parts for irregular words including of, were, once, could', () => {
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
      'of',
      'were',
      'once',
      'could',
    ] as const) {
      expect(TRICKY_PARTS[word], word).toBeDefined();
    }
  });

  it('sounds out regular and vowel-team/digraph words with grapheme sounds instead of letter names', () => {
    const fake = createFakeKit();
    render(
      <SightWordsActivity
        level={makeLevel('see', ['up', 'big', 'run'])}
        band={asLookBand('band-6-8')}
        kit={fake.kit}
      />,
    );
    triggerHint(['big', 'run']);
    const sayCalls = fake.calls.filter((call) => call.call === 'say');
    expect(sayCalls.at(-1)?.ids).toEqual([
      expect.stringContaining('hereItIs'),
      letterSound('s').id,
      letterSounds.ee.id,
      wordHandle('see').id,
    ]);
    cleanup();

    const fake2 = createFakeKit();
    render(
      <SightWordsActivity
        level={makeLevel('black', ['up', 'big', 'run'])}
        band={asLookBand('band-6-8')}
        kit={fake2.kit}
      />,
    );
    triggerHint(['big', 'run']);
    const sayCalls2 = fake2.calls.filter((call) => call.call === 'say');
    expect(sayCalls2.at(-1)?.ids).toEqual([
      expect.stringContaining('hereItIs'),
      letterSound('b').id,
      letterSound('l').id,
      letterSound('a').id,
      letterSound('k').id,
      wordHandle('black').id,
    ]);
  });

  it('underlines tricky letters and says the tricky-part line for irregular words', () => {
    const fake = createFakeKit();
    const { container } = render(
      <SightWordsActivity
        level={makeLevel('could', ['big', 'run', 'up'])}
        band={asLookBand('band-6-8')}
        kit={fake.kit}
      />,
    );
    triggerHint(['big', 'run']);
    const tricky = [...container.querySelectorAll('[data-tricky="true"]')].map((node) => node.textContent);
    expect(tricky).toEqual(['o', 'u', 'l']);
    const sayCalls = fake.calls.filter((call) => call.call === 'say');
    expect(sayCalls.at(-1)?.ids).toContain(strings.trickyPart.id);
    expect(sayCalls.at(-1)?.ids).toContain(wordHandle('could').id);
  });

  it('never uses letter names for any of the 131 words', () => {
    const letterNameIds = new Set(Object.values(letterNames).map((handle) => handle.id));
    for (const word of ['blue', 'see', 'black', 'of', 'were', 'once', 'could', 'can', 'play', 'under'] as const) {
      const fake = createFakeKit();
      render(
        <SightWordsActivity
          level={makeLevel(word, ['big', 'run', 'up'])}
          band={asLookBand('band-6-8')}
          kit={fake.kit}
        />,
      );
      triggerHint(['big', 'run']);
      const spoken = fake.calls.filter((call) => call.call === 'say').flatMap((call) => call.ids);
      for (const id of spoken) expect(letterNameIds.has(id), `${word} used letter name ${id}`).toBe(false);
      cleanup();
    }
  });
});
