// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screenKit } from '../harness/screenKit.ts';
import IsItRealActivity, { NEXT_PAUSE_MS } from './IsItRealActivity.tsx';
import { verdictOf, type IsItRealLevel } from './level.ts';
import { strings } from './strings.ts';

describe('IsItRealActivity', () => {
  afterEach(() => {
    cleanup();
  });

  it('asks for a clue before guessing without counting a mistake', () => {
    const { kit, heard } = screenKit('is-it-real');
    const level: IsItRealLevel = { cards: ['giant-fox'] };
    render(<IsItRealActivity level={level} band={asLookBand('band-6-8')} kit={kit} />);

    const real = document.querySelector<HTMLElement>('[data-verdict="real"]');
    expect(real).not.toBeNull();
    if (real === null) return;
    fireEvent.click(real);
    expect(heard.wrong).toBe(0);
    expect(heard.said).toContain(strings.checkClueFirst.id);
    expect(document.querySelector('.iir-clues')?.getAttribute('data-highlight')).toBe('true');
  });

  it('reveals clues, gives neutral feedback on misses, hints after two tries, and completes the round', async () => {
    const { kit, heard, scheduler } = screenKit('is-it-real');
    const level: IsItRealLevel = { cards: ['meadow-glow', 'rainbow-arc'] };
    render(<IsItRealActivity level={level} band={asLookBand('band-9-12')} kit={kit} />);

    const sender = document.querySelector<HTMLElement>('[data-clue="sender"]');
    expect(sender).not.toBeNull();
    if (sender === null) return;
    fireEvent.click(sender);
    expect(document.querySelector('[data-clue-text="sender"]')?.textContent).toBe(strings['meadow-glow-sender'].text);

    const wrong = document.querySelector<HTMLElement>('[data-verdict="real"]');
    if (wrong === null) return;
    fireEvent.click(wrong);
    expect(heard.wrong).toBe(1);
    fireEvent.click(wrong);
    expect(heard.wrong).toBe(2);
    expect(document.querySelector('[data-verdict="not-sure"]')?.getAttribute('data-highlight')).toBe('true');

    const right = document.querySelector<HTMLElement>(`[data-verdict="${verdictOf('meadow-glow')}"]`);
    if (right === null) return;
    fireEvent.click(right);
    await act(async () => {
      scheduler.advance(NEXT_PAUSE_MS);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(document.querySelector('[data-card="rainbow-arc"]')).not.toBeNull();
    const grownup = document.querySelector<HTMLElement>('[data-clue="grownup"]');
    const real = document.querySelector<HTMLElement>('[data-verdict="real"]');
    expect(grownup).not.toBeNull();
    expect(real).not.toBeNull();
    if (grownup === null || real === null) return;
    fireEvent.click(grownup);
    fireEvent.click(real);
    await act(async () => {
      scheduler.advance(NEXT_PAUSE_MS);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(heard.rounds).toBe(1);
    expect(heard.hints).toBe(1);
  });

  it('requires at least two clues on conflicting-clue cards without counting a mistake on the first nudge', async () => {
    const { kit, heard, scheduler } = screenKit('is-it-real', { lookBand: 'band-9-12', contentBand: 'band-9-12' });
    const level: IsItRealLevel = { cards: ['park-closed-rumor'] };
    render(<IsItRealActivity level={level} band={asLookBand('band-9-12')} kit={kit} />);

    const sender = document.querySelector<HTMLElement>('[data-clue="sender"]');
    const elsewhere = document.querySelector<HTMLElement>('[data-clue="elsewhere"]');
    const notSure = document.querySelector<HTMLElement>('[data-verdict="not-sure"]');
    if (sender === null || elsewhere === null || notSure === null) throw new Error('Missing clue or verdict controls.');

    fireEvent.click(sender);
    fireEvent.click(notSure);
    expect(heard.wrong).toBe(0);
    expect(heard.said).toContain(strings.checkTwoClues.id);
    expect(heard.rounds).toBe(0);

    fireEvent.click(elsewhere);
    fireEvent.click(notSure);
    await act(async () => {
      scheduler.advance(NEXT_PAUSE_MS);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(heard.rounds).toBe(1);
  });

  it('pauses one-button scanning during the transition after a right choice (ages 6-8, level 3, seed 3)', async () => {
    vi.useFakeTimers();
    try {
      const { generateLevel } = await import('./level.ts');
      const { installOneButtonScanner } = await import('../../../../app/one-button/scanner.ts');
      const level = generateLevel(3, 3, 'band-6-8');
      const { kit, scheduler } = screenKit('is-it-real');
      render(
        <div className='wk-activity-screen' data-activity='is-it-real' data-one-button='true'>
          <IsItRealActivity level={level} band={asLookBand('band-6-8')} kit={kit} />
        </div>,
      );

      const stop = installOneButtonScanner(document, { intervalMs: 1200 });
      act(() => {
        vi.runOnlyPendingTimers();
      });
      const rawCardId = document.querySelector('[data-card]')?.getAttribute('data-card');
      const cardId = level.cards.find((id) => id === rawCardId);
      if (cardId === undefined) throw new Error('Expected card id');
      const clue = document.querySelector<HTMLElement>('[data-clue="sender"]');
      const right = document.querySelector<HTMLElement>(`[data-verdict="${verdictOf(cardId)}"]`);
      if (clue === null || right === null) throw new Error('Missing clue or verdict');
      fireEvent.click(clue);
      fireEvent.click(right);

      act(() => {
        scheduler.advance(1220);
        vi.advanceTimersByTime(1220);
      });
      expect(document.querySelector('[data-scan-current="true"]')).toBeNull();

      await act(async () => {
        scheduler.advance(NEXT_PAUSE_MS);
        vi.advanceTimersByTime(NEXT_PAUSE_MS);
        await Promise.resolve();
      });
      expect(document.querySelector('[data-card]')?.getAttribute('data-card')).not.toBe(cardId);
      expect(document.querySelector('[data-scan-current="true"]')).not.toBeNull();
      stop();
    } finally {
      vi.useRealTimers();
    }
  });
});
