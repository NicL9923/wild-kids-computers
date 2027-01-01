// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import type { SentenceBuilderLevel } from './level.ts';
import SentenceBuilderActivity from './SentenceBuilderActivity.tsx';
import { strings } from './strings.ts';

afterEach(cleanup);

function dropTile(tileName: string, placeIndex: number): void {
  const tile = screen.getByRole('button', { name: tileName });
  // Enter picks the tile up over the first empty slot; ArrowRight steps forward across empty slots.
  fireEvent.keyDown(tile, { key: 'Enter' });
  const empties = [...document.querySelectorAll('[data-place]')].filter(
    (node) => node.getAttribute('data-filled') === 'false',
  );
  const targetOffset = empties.findIndex((node) => node.getAttribute('data-place') === String(placeIndex));
  if (targetOffset < 0) throw new Error(`place ${String(placeIndex)} is not empty`);
  for (let step = 0; step < targetOffset; step += 1) {
    fireEvent.keyDown(tile, { key: 'ArrowRight' });
  }
  fireEvent.keyDown(tile, { key: 'Enter' });
}

describe('SentenceBuilderActivity miss reasons', () => {
  it('explains capital letter placement when The and the swap places', () => {
    const fake = createFakeKit();
    const level: SentenceBuilderLevel = {
      mode: 'order',
      sentence: 'the-cat-naps-on-the-bed',
      picture: 'cat',
      words: ['The', 'cat', 'naps', 'on', 'the', 'bed'],
      tiles: [
        { id: 'word-0', word: 'the' },
        { id: 'word-1', word: 'The' },
        { id: 'word-2', word: 'cat' },
        { id: 'word-3', word: 'naps' },
        { id: 'word-4', word: 'on' },
        { id: 'word-5', word: 'bed' },
      ],
    };
    render(<SentenceBuilderActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);
    dropTile('the', 0);
    expect(fake.calls.filter((c) => c.call === 'say').at(-1)?.ids).toContain(strings.capitalStart.id);
    // Clear miss streak by placing cat, then drop The into place 4.
    dropTile('cat', 1);
    dropTile('The', 4);
    expect(fake.calls.filter((c) => c.call === 'say').at(-1)?.ids).toContain(strings.capitalLater.id);
  });

  it('explains homophone mismatches by pointing to the spelling', () => {
    const fake = createFakeKit();
    const level: SentenceBuilderLevel = {
      mode: 'order',
      sentence: 'older-their-muddy-boots',
      picture: 'boot',
      words: ['They', 'left', 'their', 'muddy', 'boots', 'by', 'the', 'back', 'door'],
      tiles: [
        { id: 'word-0', word: 'They' },
        { id: 'word-1', word: 'left' },
        { id: 'word-2', word: 'there' },
        { id: 'word-3', word: 'their' },
        { id: 'word-4', word: 'muddy' },
        { id: 'word-5', word: 'boots' },
        { id: 'word-6', word: 'by' },
        { id: 'word-7', word: 'the' },
        { id: 'word-8', word: 'back' },
        { id: 'word-9', word: 'door' },
      ],
    };
    render(<SentenceBuilderActivity level={level} band={asLookBand('band-9-12')} kit={fake.kit} />);
    dropTile('there', 2);
    expect(fake.calls.filter((c) => c.call === 'say').at(-1)?.ids).toContain(strings.homophone.id);
  });
});
