// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { EXIT_PAUSE_MS, generateLevel, STEP_PAUSE_MS } from './level.ts';
import ShellButtonsActivity from './ShellButtonsActivity.tsx';

afterEach(cleanup);

function show(difficulty = 1) {
  const level = generateLevel(1, difficulty, 'band-3-5');
  const fake = createFakeKit();
  const view = render(<ShellButtonsActivity level={level} band={asLookBand('band-3-5')} kit={fake.kit} />);
  const stage = () => view.container.querySelector<HTMLElement>('.sbtn-stage');
  const button = (id: 'exit' | 'replay' | 'sound' | 'next') => {
    const found = view.container.querySelector<HTMLButtonElement>(`[data-toy-button="${id}"]`);
    if (found === null) throw new Error(`Missing button ${id}`);
    return found;
  };
  const page = () => view.container.querySelector<HTMLElement>('.sbtn-screen')?.dataset.page;
  const calls = (kind: 'correct' | 'wrong' | 'round-complete') => fake.calls.filter((call) => call.call === kind);
  const pause = (ms = STEP_PAUSE_MS) => act(() => fake.scheduler.advance(ms));
  return { fake, stage, button, page, calls, pause };
}

describe('ShellButtonsActivity', () => {
  it('keeps the starting sound state when Sound is pressed before Replay', () => {
    const shown = show(1);
    expect(shown.stage()?.dataset.step).toBe('replay');
    expect(shown.stage()?.dataset.muted).toBe('false');

    fireEvent.click(shown.button('sound'));
    expect(shown.calls('wrong')).toHaveLength(1);
    expect(shown.stage()?.dataset.muted).toBe('false');

    fireEvent.click(shown.button('replay'));
    expect(shown.calls('correct')).toHaveLength(1);
    shown.pause();

    expect(shown.stage()?.dataset.step).toBe('sound-off');
    expect(shown.stage()?.dataset.muted).toBe('false');
    fireEvent.click(shown.button('sound'));
    expect(shown.calls('wrong')).toHaveLength(1);
    expect(shown.calls('correct')).toHaveLength(2);
    expect(shown.stage()?.dataset.muted).toBe('true');
  });

  it('keeps the starting page when Next is pressed before its turn', () => {
    const shown = show(1);
    expect(shown.page()).toBe('0');
    fireEvent.click(shown.button('next'));
    expect(shown.calls('wrong')).toHaveLength(1);
    expect(shown.page()).toBe('0');
  });

  it('walks through all five steps in order and finishes the round', () => {
    const shown = show(1);
    fireEvent.click(shown.button('replay'));
    shown.pause();
    expect(shown.stage()?.dataset.step).toBe('sound-off');
    fireEvent.click(shown.button('sound'));
    shown.pause();
    expect(shown.stage()?.dataset.step).toBe('sound-on');
    fireEvent.click(shown.button('sound'));
    shown.pause();
    expect(shown.stage()?.dataset.step).toBe('next');
    fireEvent.click(shown.button('next'));
    shown.pause();
    expect(shown.stage()?.dataset.step).toBe('exit');
    fireEvent.click(shown.button('exit'));
    shown.pause(EXIT_PAUSE_MS);
    expect(shown.calls('round-complete')).toHaveLength(1);
  });
});
