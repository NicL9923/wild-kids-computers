// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { generateLevel } from './level.ts';
import PressAndHoldActivity from './PressAndHoldActivity.tsx';

afterEach(cleanup);

function show(difficulty = 1) {
  const level = generateLevel(1, difficulty, 'band-3-5');
  const fake = createFakeKit();
  const view = render(<PressAndHoldActivity level={level} band={asLookBand('band-3-5')} kit={fake.kit} />);
  const stage = () => view.container.querySelector<HTMLElement>('.hold-stage');
  const can = () => {
    const found = view.container.querySelector<HTMLButtonElement>('.hold-can');
    if (found === null) throw new Error('Missing watering can');
    return found;
  };
  const calls = (kind: 'correct' | 'hint' | 'round-complete') => fake.calls.filter((call) => call.call === kind);
  const advance = (totalMs: number, stepMs = 80) => {
    const steps = Math.ceil(totalMs / stepMs);
    for (let i = 0; i < steps; i += 1) {
      act(() => fake.scheduler.advance(stepMs));
    }
  };
  return { level, fake, stage, can, calls, advance };
}

describe('PressAndHoldActivity', () => {
  it('stops holding when Space is released after focus moves away from the watering can', () => {
    const shown = show(1);
    const other = document.createElement('button');
    document.body.append(other);
    shown.can().focus();

    fireEvent.keyDown(shown.can(), { key: ' ', code: 'Space' });
    shown.advance(160, 80);
    expect(shown.stage()?.dataset.holding).toBe('true');

    act(() => other.focus());
    expect(document.activeElement).toBe(other);
    expect({
      afterBlurHolding: shown.stage()?.dataset.holding,
      afterBlurReleases: shown.stage()?.dataset.releases,
      afterBlurHints: shown.calls('hint').length,
    }).toEqual({ afterBlurHolding: 'false', afterBlurReleases: '1', afterBlurHints: 1 });
    fireEvent.keyUp(other, { key: ' ', code: 'Space' });
    shown.advance(shown.level.holdMs + 400, 80);

    expect({
      holding: shown.stage()?.dataset.holding,
      bloomed: shown.stage()?.dataset.bloomed,
      growth: shown.stage()?.dataset.growth,
      releases: shown.stage()?.dataset.releases,
    }).toEqual({ holding: 'false', bloomed: 'false', growth: '13', releases: '1' });
    other.remove();
  });

  it('stops holding when Space keyup lands on window without reaching the button', () => {
    const shown = show(1);
    shown.can().focus();

    fireEvent.keyDown(shown.can(), { key: ' ', code: 'Space' });
    shown.advance(160, 80);
    expect(shown.stage()?.dataset.holding).toBe('true');

    fireEvent.keyUp(window, { key: ' ', code: 'Space' });
    shown.advance(shown.level.holdMs + 400, 80);

    expect(shown.stage()?.dataset.holding).toBe('false');
    expect(shown.stage()?.dataset.bloomed).toBe('false');
    expect(shown.calls('correct')).toHaveLength(0);
  });

  it('blooms when Space is held on the watering can until full', () => {
    const shown = show(1);
    shown.can().focus();
    fireEvent.keyDown(shown.can(), { key: ' ', code: 'Space' });
    shown.advance(shown.level.holdMs + 240, 80);
    expect(shown.stage()?.dataset.bloomed).toBe('true');
    expect(shown.calls('correct')).toHaveLength(1);
  });
});
