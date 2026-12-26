// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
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
    render(<IsItRealActivity level={level} band='band-6-8' kit={kit} />);

    const real = document.querySelector<HTMLElement>('[data-verdict="real"]');
    expect(real).not.toBeNull();
    if (real === null) return;
    fireEvent.click(real);
    expect(heard.wrong).toBe(0);
    expect(heard.said).toContain(strings.checkClueFirst.id);
    expect(document.querySelector('.iir-clues')?.getAttribute('data-highlight')).toBe('true');
  });

  it('reveals clues, gives neutral feedback on misses, hints after two tries, and completes the round', () => {
    const { kit, heard, scheduler } = screenKit('is-it-real');
    const level: IsItRealLevel = { cards: ['meadow-glow', 'rainbow-arc'] };
    render(<IsItRealActivity level={level} band='band-9-12' kit={kit} />);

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
    act(() => {
      scheduler.advance(NEXT_PAUSE_MS);
    });

    expect(document.querySelector('[data-card="rainbow-arc"]')).not.toBeNull();
    const grownup = document.querySelector<HTMLElement>('[data-clue="grownup"]');
    const real = document.querySelector<HTMLElement>('[data-verdict="real"]');
    expect(grownup).not.toBeNull();
    expect(real).not.toBeNull();
    if (grownup === null || real === null) return;
    fireEvent.click(grownup);
    fireEvent.click(real);
    act(() => {
      scheduler.advance(NEXT_PAUSE_MS);
    });
    expect(heard.rounds).toBe(1);
    expect(heard.hints).toBe(1);
  });
});
