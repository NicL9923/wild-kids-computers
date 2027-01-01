// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { asLookBand } from '../../../../core/bands.ts';
import { pairsForTarget, type WaysToMakeTenLevel } from './level.ts';
import WaysToMakeTenActivity from './WaysToMakeTenActivity.tsx';

afterEach(cleanup);

function makeLevel(target: number, cards: readonly number[]): WaysToMakeTenLevel {
  return {
    target,
    cards,
    expectedPairs: pairsForTarget(target, cards),
  };
}

function mustQuery(container: HTMLElement, selector: string): Element {
  const el = container.querySelector(selector);
  if (el === null) throw new Error(`Missing ${selector}`);
  return el;
}

describe('WaysToMakeTenActivity', () => {
  it('clears a picked card on a second press when its double is not the target, with no mistake', () => {
    const fake = createFakeKit();
    const level = makeLevel(10, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const view = render(<WaysToMakeTenActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);

    const card3 = mustQuery(view.container, '[data-number="3"]');
    fireEvent.click(card3);
    expect(card3.getAttribute('aria-pressed')).toBe('true');

    // Second press on 3 (3 + 3 !== 10) undoes the pick without calling feedback.wrong.
    fireEvent.click(card3);
    expect(card3.getAttribute('aria-pressed')).toBe('false');
    expect(fake.calls.some((call) => call.call === 'wrong')).toBe(false);
  });

  it('submits a double on a second press when doubling the card equals the target', () => {
    const fake = createFakeKit();
    const level = makeLevel(10, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const view = render(<WaysToMakeTenActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);

    const card5 = mustQuery(view.container, '[data-number="5"]');
    fireEvent.click(card5);
    fireEvent.click(card5);
    expect(view.container.querySelector('[data-found-way="5+5"]')).not.toBeNull();
    expect(fake.calls.some((call) => call.call === 'wrong')).toBe(false);
  });

  it('lets Clear pick cancel any first pick, including the half-target card', () => {
    const fake = createFakeKit();
    const level = makeLevel(10, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const view = render(<WaysToMakeTenActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);

    const cancel = mustQuery(view.container, '[data-cancel-pick="true"]');
    if (!(cancel instanceof HTMLButtonElement)) throw new Error('Expected Clear pick button');
    expect(cancel.disabled).toBe(true);

    const card5 = mustQuery(view.container, '[data-number="5"]');
    fireEvent.click(card5);
    expect(card5.getAttribute('aria-pressed')).toBe('true');
    expect(cancel.disabled).toBe(false);

    fireEvent.click(cancel);
    expect(card5.getAttribute('aria-pressed')).toBe('false');
    expect(cancel.disabled).toBe(true);
    expect(fake.calls.some((call) => call.call === 'wrong')).toBe(false);
  });
});
