// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { asLookBand } from '../../../../core/bands.ts';
import { screenKit } from '../harness/screenKit.ts';
import { generateLevel, TOY_CLIPS } from './level.ts';
import PauseAndChooseActivity from './PauseAndChooseActivity.tsx';

function clickEl(selector: string): void {
  const el = document.querySelector<HTMLElement>(selector);
  if (el === null) throw new Error(`Missing ${selector}`);
  fireEvent.click(el);
}

describe('PauseAndChooseActivity', () => {
  afterEach(() => {
    cleanup();
  });

  it('draws the clip scene, switches pulls off in Settings, and completes the round', () => {
    const level = generateLevel(7, 1, 'band-6-8');
    const { kit, heard, scheduler } = screenKit('pause-and-choose', {
      lookBand: 'band-6-8',
      contentBand: 'band-6-8',
    });
    render(<PauseAndChooseActivity level={level} band={asLookBand('band-6-8')} kit={kit} />);

    expect(document.querySelector(`[data-clip-scene="${level.clip.id}"]`)).not.toBeNull();
    for (const pull of level.activePulls) {
      clickEl(`[data-pull="${pull}"]`);
    }
    expect(document.querySelector('.pac-stage')?.getAttribute('data-phase')).toBe('switch');

    clickEl('[data-action="open-settings"]');
    expect(document.querySelector('[data-testid="pac-settings"]')).not.toBeNull();

    for (const pull of level.activePulls) {
      clickEl(`[data-setting="${pull}"]`);
    }
    expect(document.querySelector('[data-testid="pac-calm-banner"]')).not.toBeNull();

    act(() => {
      scheduler.advance(1700);
    });
    expect(heard.rounds).toBe(1);
  });

  it('renders a distinct drawn scene for every toy clip', () => {
    for (const clip of TOY_CLIPS) {
      const base = generateLevel(1, 2, 'band-9-12');
      const level = { ...base, clip };
      const { kit } = screenKit('pause-and-choose', {
        lookBand: 'band-9-12',
        contentBand: 'band-9-12',
      });
      render(<PauseAndChooseActivity level={level} band={asLookBand('band-9-12')} kit={kit} />);
      const scene = document.querySelector(`[data-clip-scene="${clip.id}"]`);
      expect(scene).not.toBeNull();
      expect(scene?.children.length).toBeGreaterThan(2);
      cleanup();
    }
  });
});
