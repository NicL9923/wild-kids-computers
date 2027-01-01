// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { numberHandle } from '../../../../core/strings/shared/index.ts';
import BigSumsActivity from './BigSumsActivity.tsx';
import type { SumLevel } from './level.ts';
import { strings } from './strings.ts';

afterEach(cleanup);

/** 47 + 38 = 85: the ones trade ten ones for one ten. */
const SUM: SumLevel = { operation: 'add', top: 47, bottom: 38, answer: 85, showBlocks: true };

function play(level: SumLevel = SUM) {
  const fake = createFakeKit();
  const view = render(<BigSumsActivity level={level} band={asLookBand('band-9-12')} kit={fake.kit} />);
  const key = (digit: number) => {
    const button = view.container.querySelector<HTMLButtonElement>(`[data-digit="${String(digit)}"]`);
    if (button === null) throw new Error(`No key for ${String(digit)}.`);
    return button;
  };
  const boxes = () => [...view.container.querySelectorAll('[data-column]')].map((box) => box.textContent);
  const done = () => fake.calls.filter((call) => call.call === 'round-complete');
  return { ...view, fake, key, boxes, done };
}

describe('BigSumsActivity', () => {
  it('writes the answer from the ones, shows the traded one, and ends the round', () => {
    const { container, fake, key, boxes, done } = play();
    expect(container.querySelector('.bs-blocks')).not.toBeNull();
    expect(container.querySelector('[data-column-mark="1"]')?.textContent).toBe('');
    fireEvent.click(key(5));
    expect(boxes()).toEqual(['', '5']);
    expect(container.querySelector('[data-column-mark="1"]')?.textContent).toBe('1');
    fireEvent.click(key(8));
    expect(boxes()).toEqual(['8', '5']);
    act(() => fake.scheduler.advance(60_000));
    expect(done()).toHaveLength(1);
  });

  it('brings faded blocks back after a miss', () => {
    const { container, key } = play({ ...SUM, showBlocks: false });
    expect(container.querySelector('.bs-blocks')).toBeNull();
    fireEvent.click(key(1));
    expect(container.querySelector('.bs-blocks')).not.toBeNull();
  });

  it('explains the column after two wrong digits using trade wording, and counts one hint', () => {
    const { fake, key, boxes } = play();
    fireEvent.click(key(1));
    fireEvent.click(key(2));
    expect(key(5).dataset['state']).toBe('hint');
    expect(key(1).disabled).toBe(true);
    expect(fake.calls.filter((call) => call.call === 'hint')).toHaveLength(1);
    const said = fake.calls.flatMap((call) => (call.call === 'say' ? call.ids : []));
    expect(said).toEqual(expect.arrayContaining([strings.ones.id, numberHandle(15).id, strings.andTradeTen.id]));
    expect(boxes()).toEqual(['', '']);
  });

  it.each([
    {
      level: { operation: 'add', top: 748, bottom: 183, answer: 931, showBlocks: true },
      read: '7 hundred 48 + 1 hundred 83 =',
    },
    {
      level: { operation: 'subtract', top: 748, bottom: 483, answer: 265, showBlocks: true },
      read: '7 hundred 48 − 4 hundred 83 =',
    },
    {
      level: { operation: 'subtract', top: 500, bottom: 300, answer: 200, showBlocks: true },
      read: '5 hundred − 3 hundred =',
    },
    { level: SUM, read: '47 + 38 =' },
  ] as const)('reads out $read, with no part of the answer', ({ level, read }) => {
    const { container } = play(level);
    expect(container.querySelector('.wk-visually-hidden')?.textContent).toBe(read);
  });

  it('takes the number keys, but not held ones', () => {
    const { boxes } = play();
    fireEvent.keyDown(window, { key: '5', repeat: true });
    expect(boxes()).toEqual(['', '']);
    fireEvent.keyDown(window, { key: '5' });
    expect(boxes()).toEqual(['', '5']);
  });

  it('has a box only for the places the answer reaches', () => {
    const { boxes } = play({ operation: 'subtract', top: 601, bottom: 587, answer: 14, showBlocks: false });
    expect(boxes()).toEqual(['', '']);
  });

  it('trades ten in a column that needs it', () => {
    const { container, key } = play({ operation: 'subtract', top: 52, bottom: 27, answer: 25, showBlocks: true });
    fireEvent.click(key(5));
    expect(container.querySelector('[data-column-mark="0"]')?.textContent).toBe('12');
    expect(container.querySelector('[data-column-mark="1"]')?.textContent).toBe('−1');
  });

  it('says trade one ten for the ones column and trade one hundred for the tens column', () => {
    const { fake, key } = play({ operation: 'subtract', top: 905, bottom: 427, answer: 478, showBlocks: false });
    fireEvent.click(key(1));
    fireEvent.click(key(3));
    const onesSaid = fake.calls.flatMap((call) => (call.call === 'say' ? call.ids : []));
    expect(onesSaid).toContain(strings.tradeTen.id);
    expect(onesSaid).not.toContain(strings.tradeHundred.id);
    fake.calls.length = 0;
    fireEvent.click(key(8));
    fireEvent.click(key(1));
    fireEvent.click(key(3));
    const tensSaid = fake.calls.flatMap((call) => (call.call === 'say' ? call.ids : []));
    expect(tensSaid).toContain(strings.tradeHundred.id);
    expect(tensSaid).not.toContain(strings.tradeTen.id);
  });
});
