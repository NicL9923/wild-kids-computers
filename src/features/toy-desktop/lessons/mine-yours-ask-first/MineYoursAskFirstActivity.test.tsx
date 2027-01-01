// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { screenKit } from '../harness/screenKit.ts';
import { kindOf, type MineYoursLevel } from './level.ts';
import MineYoursAskFirstActivity, { NEXT_PAUSE_MS } from './MineYoursAskFirstActivity.tsx';
import { strings } from './strings.ts';

afterEach(cleanup);

function click(container: HTMLElement, selector: string): void {
  const button = container.querySelector<HTMLElement>(selector);
  if (button === null) throw new Error(`missing ${selector}`);
  fireEvent.click(button);
}

describe('MineYoursAskFirstActivity', () => {
  it('blocks sharing someone else drawing and hints after two unsafe tries', () => {
    const level: MineYoursLevel = { cards: ['sam-drawing'], showCopyStep: false };
    const { kit, heard } = screenKit('mine-yours-ask-first');
    const view = render(<MineYoursAskFirstActivity level={level} band={asLookBand('band-6-8')} kit={kit} />);

    click(view.container, '[data-choice="share"]');
    click(view.container, '[data-choice="share"]');
    expect(heard.wrong).toBe(2);
    expect(view.container.querySelector('[data-choice="ask"]')?.getAttribute('data-highlight')).toBe('true');
  });

  it('shows the two-screen copy lesson at band-9-12 after sorting cards', async () => {
    const level: MineYoursLevel = { cards: ['fox-painting', 'house-number-photo'], showCopyStep: true };
    const { kit, heard, scheduler } = screenKit('mine-yours-ask-first');
    const view = render(<MineYoursAskFirstActivity level={level} band={asLookBand('band-9-12')} kit={kit} />);

    for (const card of level.cards) {
      click(view.container, `[data-choice="${kindOf(card)}"]`);
      await act(async () => {
        scheduler.advance(NEXT_PAUSE_MS);
        await Promise.resolve();
        await Promise.resolve();
      });
    }

    expect(view.container.querySelector('[data-phase="send"]')).not.toBeNull();
    expect(view.container.querySelector('[data-screen="yours"] .mya-copy-picture')).not.toBeNull();
    expect(view.container.querySelector('[data-screen="theirs"] .mya-empty')).not.toBeNull();

    click(view.container, '[data-copy-action="send"]');
    expect(view.container.querySelector('[data-screen="yours"] .mya-copy-picture')).not.toBeNull();
    expect(view.container.querySelector('[data-screen="theirs"] .mya-copy-picture')).not.toBeNull();

    click(view.container, '[data-copy-action="delete"]');
    expect(view.container.querySelector('[data-screen="yours"] .mya-empty')).not.toBeNull();
    expect(view.container.querySelector('[data-screen="theirs"] .mya-copy-picture')).not.toBeNull();
    expect(heard.said).toContain(strings.copyStays.id);

    click(view.container, '[data-copy-action="done"]');
    expect(heard.rounds).toBe(1);
  });
});
