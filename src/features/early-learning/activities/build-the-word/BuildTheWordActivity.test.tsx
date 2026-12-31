// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { strings as emojiNames } from '../../../../core/strings/shared/emoji.ts';
import { strings as letterSounds } from '../../../../core/strings/shared/letterSounds.ts';
import { letterName, letterSound } from '../../reading/alphabet.ts';
import BuildTheWordActivity from './BuildTheWordActivity.tsx';
import { generateLevel, lettersOfWord, type BuildTheWordLevel } from './level.ts';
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

describe('BuildTheWordActivity phonics speech', () => {
  it('groups sh into one tile, speaks sh sound, and finishes with sh-i-p-ship', () => {
    const fake = createFakeKit();
    render(<BuildTheWordActivity level={makeLevel('ship')} band={asLookBand('band-6-8')} kit={fake.kit} />);
    const tiles = screen.getAllByRole('button').filter((button) => button.hasAttribute('data-tile'));
    expect(tiles.map((button) => button.textContent)).toEqual(['sh', 'i', 'p']);
    const shTile = tiles[0];
    if (shTile === undefined) throw new Error('missing sh tile');
    fireEvent.focus(shTile);
    expect(fake.calls).toContainEqual({ call: 'label', ids: [letterSounds.sh.id] });

    for (const part of ['sh', 'i', 'p']) {
      const tile = tiles.find((button) => button.textContent === part);
      if (tile === undefined) throw new Error(`missing tile ${part}`);
      fireEvent.keyDown(tile, { key: 'Enter' });
      fireEvent.keyDown(tile, { key: 'Enter' });
    }
    const sayCalls = fake.calls.filter((call) => call.call === 'say');
    expect(sayCalls.at(-1)).toEqual({
      call: 'say',
      ids: [letterSounds.sh.id, letterSound('i').id, letterSound('p').id, emojiNames.ship.id],
    });
  });

  it('uses long vowel sound, voiced s, and silent e letter name for final-e words', () => {
    const fake = createFakeKit();
    render(<BuildTheWordActivity level={makeLevel('rose')} band={asLookBand('band-6-8')} kit={fake.kit} />);
    const tiles = screen.getAllByRole('button').filter((button) => button.hasAttribute('data-tile'));
    const oTile = tiles.find((button) => button.textContent === 'o');
    const eTile = tiles.find((button) => button.textContent === 'e');
    if (oTile === undefined || eTile === undefined) throw new Error('missing tile');
    fireEvent.focus(oTile);
    expect(fake.calls).toContainEqual({ call: 'label', ids: [letterSounds.oa.id] });
    fireEvent.focus(eTile);
    expect(fake.calls).toContainEqual({ call: 'label', ids: [letterName('e').id] });

    for (const part of ['r', 'o', 's', 'e']) {
      const tile = tiles.find((button) => button.textContent === part);
      if (tile === undefined) throw new Error(`missing tile ${part}`);
      fireEvent.keyDown(tile, { key: 'Enter' });
      fireEvent.keyDown(tile, { key: 'Enter' });
    }
    const sayCalls = fake.calls.filter((call) => call.call === 'say');
    expect(sayCalls.at(-1)).toEqual({
      call: 'say',
      ids: [letterSound('r').id, letterSounds.oa.id, letterSounds.z.id, emojiNames.rose.id],
    });
  });

  it('speaks isolated letter sounds for regular CVC words', () => {
    const fake = createFakeKit();
    render(<BuildTheWordActivity level={makeLevel('cat')} band={asLookBand('band-6-8')} kit={fake.kit} />);
    const cTile = screen.getAllByRole('button', { name: 'c' })[0];
    expect(cTile).toBeDefined();
    if (cTile === undefined) return;
    fireEvent.focus(cTile);
    expect(fake.calls).toContainEqual({ call: 'label', ids: [letterSound('c').id] });
  });

  it('never gives a spare tile the same spoken cue as a tile of the word, including nose at level 9 seed 10', () => {
    const level = generateLevel(10, 9, 'band-6-8');
    expect(level.word).toBe('nose');
    const fake = createFakeKit();
    render(<BuildTheWordActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);
    const tiles = screen.getAllByRole('button').filter((button) => button.hasAttribute('data-tile'));
    const seen = new Map<string, string>();
    for (const tile of tiles) {
      const before = fake.calls.length;
      fireEvent.focus(tile);
      const label = fake.calls.slice(before).find((call) => call.call === 'label');
      const key = (label?.ids ?? []).join(' ');
      const letter = tile.textContent ?? '';
      const other = seen.get(key);
      if (other !== undefined && other !== letter) {
        throw new Error(`Tiles "${other}" and "${letter}" in "${level.word}" both play "${key}".`);
      }
      seen.set(key, letter);
    }
  });
});
