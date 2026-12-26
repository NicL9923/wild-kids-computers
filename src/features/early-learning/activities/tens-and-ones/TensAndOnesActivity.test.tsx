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
});
