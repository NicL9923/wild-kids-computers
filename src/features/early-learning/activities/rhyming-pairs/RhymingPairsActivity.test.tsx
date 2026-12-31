// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { strings as emojiNames } from '../../../../core/strings/shared/emoji.ts';
import type { RhymingPairsLevel } from './level.ts';
import RhymingPairsActivity from './RhymingPairsActivity.tsx';
import { strings } from './strings.ts';

afterEach(cleanup);

const LEVEL: RhymingPairsLevel = {
  cards: [
    { word: 'whale', rhyme: 'ail' },
    { word: 'bed', rhyme: 'ed' },
    { word: 'bread', rhyme: 'ed' },
    { word: 'snail', rhyme: 'ail' },
  ],
};

function tap(element: HTMLElement): void {
  fireEvent.pointerDown(element, { pointerType: 'touch' });
  fireEvent.focus(element);
  fireEvent.pointerUp(element, { pointerType: 'touch' });
  fireEvent.click(element);
}

describe('RhymingPairsActivity', () => {
  it('reads every card in screen order after the instruction and lights each one up', () => {
    const fake = createFakeKit();
    render(<RhymingPairsActivity level={LEVEL} band={asLookBand('band-3-5')} kit={fake.kit} />);
    fake.scheduler.advance(0);
    expect(fake.calls).toContainEqual({
      call: 'say',
      ids: [strings.instruction.id, emojiNames.whale.id, emojiNames.bed.id, emojiNames.bread.id, emojiNames.snail.id],
    });
  });

  it('on touch, first tap only names a card with no mistake; second tap picks and matches it', () => {
    const fake = createFakeKit();
    render(<RhymingPairsActivity level={LEVEL} band={asLookBand('band-3-5')} kit={fake.kit} />);
    const whale = screen.getByRole('button', { name: 'whale' });
    const bed = screen.getByRole('button', { name: 'bed' });
    const snail = screen.getByRole('button', { name: 'snail' });

    // First tap on whale listens only.
    tap(whale);
    expect(whale.getAttribute('aria-pressed')).toBe('false');
    expect(whale.getAttribute('data-heard')).toBe('true');

    // Second tap on whale picks it.
    tap(whale);
    expect(whale.getAttribute('aria-pressed')).toBe('true');

    // First tap on bed listens only — must NOT count a mistake!
    tap(bed);
    expect(fake.calls.some((call) => call.call === 'wrong')).toBe(false);
    expect(whale.getAttribute('aria-pressed')).toBe('true');

    // First tap on snail listens only, second tap matches whale and snail.
    tap(snail);
    expect(whale.getAttribute('data-matched')).toBe('false');
    tap(snail);
    expect(whale.getAttribute('data-matched')).toBe('true');
    expect(snail.getAttribute('data-matched')).toBe('true');
    expect(fake.calls.some((call) => call.call === 'wrong')).toBe(false);
  });

  it('keeps mouse clicks picking immediately on the first click', () => {
    const fake = createFakeKit();
    render(<RhymingPairsActivity level={LEVEL} band={asLookBand('band-3-5')} kit={fake.kit} />);
    const whale = screen.getByRole('button', { name: 'whale' });
    fireEvent.pointerDown(whale, { pointerType: 'mouse' });
    fireEvent.click(whale);
    expect(whale.getAttribute('aria-pressed')).toBe('true');
  });
});
