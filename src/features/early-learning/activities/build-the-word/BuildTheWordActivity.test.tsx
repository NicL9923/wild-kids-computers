// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { strings as emojiNames } from '../../../../core/strings/shared/emoji.ts';
import { letterName, letterSound } from '../../reading/alphabet.ts';
import BuildTheWordActivity from './BuildTheWordActivity.tsx';
import { lettersOfWord, type BuildTheWordLevel } from './level.ts';
import type { BuildWord } from './words.ts';

afterEach(cleanup);

function makeLevel(word: BuildWord): BuildTheWordLevel {
  const letters = lettersOfWord(word);
  return {
    word,
    letters,
    guide: false,
    tiles: letters.map((letter, index) => ({ id: `tile-${index}`, letter })),
  };
}

describe('BuildTheWordActivity digraph speech', () => {
  it('speaks letter names and finishes with only the word for digraph and ck words', () => {
    const fake = createFakeKit();
    render(<BuildTheWordActivity level={makeLevel('ship')} band='band-6-8' kit={fake.kit} />);
    const tiles = screen.getAllByRole('button', { name: /^[a-z]$/ });
    const sTile = tiles.find((button) => button.textContent === 's');
    expect(sTile).toBeDefined();
    if (sTile === undefined) return;
    fireEvent.focus(sTile);
    expect(fake.calls).toContainEqual({ call: 'label', ids: [letterName('s').id] });
    expect(fake.calls).not.toContainEqual({ call: 'label', ids: [letterSound('s').id] });

    for (const letter of ['s', 'h', 'i', 'p']) {
      const tile = tiles.find((button) => button.textContent === letter);
      if (tile === undefined) throw new Error('missing tile');
      // Enter picks the tile up over the first empty slot, and the second Enter places it.
      fireEvent.keyDown(tile, { key: 'Enter' });
      fireEvent.keyDown(tile, { key: 'Enter' });
    }
    const sayCalls = fake.calls.filter((call) => call.call === 'say');
    expect(sayCalls.at(-1)).toEqual({ call: 'say', ids: [emojiNames.ship.id] });
  });

  it('speaks isolated letter sounds for regular CVC words', () => {
    const fake = createFakeKit();
    render(<BuildTheWordActivity level={makeLevel('cat')} band='band-6-8' kit={fake.kit} />);
    const cTile = screen.getAllByRole('button', { name: 'c' })[0];
    expect(cTile).toBeDefined();
    if (cTile === undefined) return;
    fireEvent.focus(cTile);
    expect(fake.calls).toContainEqual({ call: 'label', ids: [letterSound('c').id] });
  });
});
