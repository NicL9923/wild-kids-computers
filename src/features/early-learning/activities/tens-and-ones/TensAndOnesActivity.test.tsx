// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { generateLevel } from './level.ts';
import TensAndOnesActivity from './TensAndOnesActivity.tsx';

afterEach(cleanup);

describe('TensAndOnesActivity', () => {
  it('supports placing 9 tens and 19 ones (total 109) without throwing on numberHandle', () => {
    const level = generateLevel(7, 4, 'band-6-8');
    const fake = createFakeKit();
    const { container } = render(<TensAndOnesActivity level={level} band='band-6-8' kit={fake.kit} />);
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
    const { container } = render(<TensAndOnesActivity level={level} band='band-6-8' kit={fake.kit} />);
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
});
