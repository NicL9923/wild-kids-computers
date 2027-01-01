// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { generateLevel } from './level.ts';
import { strings } from './strings.ts';
import TensAndOnesActivity from './TensAndOnesActivity.tsx';

afterEach(cleanup);

describe('TensAndOnesActivity', () => {
  it('supports placing 9 tens and 19 ones (total 109) without throwing on numberHandle', () => {
    const level = generateLevel(7, 4, 'band-6-8');
    const fake = createFakeKit();
    const { container } = render(<TensAndOnesActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);
    const tenBtn = container.querySelector<HTMLButtonElement>('[data-supply="ten"]');
    const oneBtn = container.querySelector<HTMLButtonElement>('[data-supply="one"]');
    const checkBtn = container.querySelector<HTMLButtonElement>('[data-action="check"]');
    if (!tenBtn || !oneBtn || !checkBtn) throw new Error('Missing controls');

    for (let i = 0; i < 9; i += 1) {
      act(() => {
        fireEvent.keyDown(tenBtn, { key: 'Enter' });
      });
      act(() => {
        fireEvent.keyDown(tenBtn, { key: 'Enter' });
      });
    }
    for (let i = 0; i < 19; i += 1) {
      act(() => {
        fireEvent.keyDown(oneBtn, { key: 'Enter' });
      });
      act(() => {
        fireEvent.keyDown(oneBtn, { key: 'Enter' });
      });
    }
    expect(container.querySelector('[data-tens]')?.getAttribute('data-tens')).toBe('9');
    expect(container.querySelector('[data-ones]')?.getAttribute('data-ones')).toBe('19');
    expect(container.querySelector('[data-total]')?.getAttribute('data-total')).toBe('109');
    expect(() => fireEvent.click(checkBtn)).not.toThrow();
  });

  it('defers regrouped counts and speech after trading on level 6 until a hint or correct answer', () => {
    const level = generateLevel(3, 6, 'band-6-8');
    expect(level.mode).toBe('trade');
    expect(level.ask).toBe('tens');
    const fake = createFakeKit();
    const { container } = render(<TensAndOnesActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);
    const tradeBtn = container.querySelector<HTMLButtonElement>('[data-action="trade"]');
    if (!tradeBtn) throw new Error('Missing trade button');

    // Before trading, the starting blocks are labeled so the child sees what to regroup.
    expect(container.textContent).toContain(`Tens: ${String(level.startTens)}`);
    expect(container.textContent).toContain(`Ones: ${String(level.startOnes)}`);

    fireEvent.click(tradeBtn);

    // After trading, regrouped blocks show, but counts and spoken tens/ones wait for hint or right answer.
    expect(container.querySelector('[data-tens]')?.getAttribute('data-tens')).toBe(String(level.tens));
    expect(container.querySelector('[data-ones]')?.getAttribute('data-ones')).toBe(String(level.ones));
    expect(container.textContent).not.toContain(`Tens: ${String(level.tens)}`);
    expect(container.textContent).not.toContain(`Ones: ${String(level.ones)}`);
    expect(fake.calls.filter((call) => call.call === 'say')).toEqual([]);

    // Two wrong choices trigger the hint, which reveals the counts.
    const wrong = [...container.querySelectorAll<HTMLButtonElement>('[data-tried]')].filter(
      (button) => button.textContent !== String(level.answer),
    );
    const [firstWrong, secondWrong] = wrong;
    if (!firstWrong || !secondWrong) throw new Error('Expected at least two wrong choices on level 6');
    fireEvent.click(firstWrong);
    fireEvent.click(secondWrong);
    expect(container.textContent).toContain(`Tens: ${String(level.tens)}`);
    expect(container.textContent).toContain(`Ones: ${String(level.ones)}`);
  });

  it('switches the replayable instruction away from trading once the trade button is gone', () => {
    const levelTens = generateLevel(3, 6, 'band-6-8');
    const fakeTens = createFakeKit();
    const tensView = render(<TensAndOnesActivity level={levelTens} band={asLookBand('band-6-8')} kit={fakeTens.kit} />);
    const tradeTensBtn = tensView.container.querySelector<HTMLButtonElement>('[data-action="trade"]');
    if (!tradeTensBtn) throw new Error('Missing trade button on level 6');
    fireEvent.click(tradeTensBtn);
    expect(tensView.container.querySelector('[data-action="trade"]')).toBeNull();
    const lastTens = fakeTens.calls.filter((call) => call.call === 'instruction').at(-1);
    expect(lastTens && 'ids' in lastTens ? lastTens.ids : undefined).toEqual([strings.howManyTens.id]);
    expect(fakeTens.calls.filter((call) => call.call === 'say')).toEqual([]);
    cleanup();

    const levelTotal = generateLevel(1, 5, 'band-6-8');
    expect(levelTotal.mode).toBe('trade');
    expect(levelTotal.ask).toBe('total');
    const fakeTotal = createFakeKit();
    const totalView = render(
      <TensAndOnesActivity level={levelTotal} band={asLookBand('band-6-8')} kit={fakeTotal.kit} />,
    );
    const tradeTotalBtn = totalView.container.querySelector<HTMLButtonElement>('[data-action="trade"]');
    if (!tradeTotalBtn) throw new Error('Missing trade button on level 5');
    fireEvent.click(tradeTotalBtn);
    expect(totalView.container.querySelector('[data-action="trade"]')).toBeNull();
    const lastTotal = fakeTotal.calls.filter((call) => call.call === 'instruction').at(-1);
    expect(lastTotal && 'ids' in lastTotal ? lastTotal.ids : undefined).not.toEqual([strings.tradeThenTotal.id]);
    expect(fakeTotal.calls.filter((call) => call.call === 'say')).toEqual([]);
  });
});
