// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { generateLevel } from './level.ts';
import QuickLookActivity from './QuickLookActivity.tsx';
import { strings } from './strings.ts';

afterEach(cleanup);

describe('QuickLookActivity', () => {
  it('lets the child cover and look again repeatedly with no hint or mistake counted', () => {
    const level = generateLevel(12, 3, 'band-3-5');
    const fake = createFakeKit();
    const { container } = render(<QuickLookActivity level={level} band={asLookBand('band-3-5')} kit={fake.kit} />);
    const stage = container.querySelector('.ql-stage');
    expect(stage?.getAttribute('data-covered')).toBe('false');

    for (let i = 0; i < 4; i += 1) {
      const cover = container.querySelector<HTMLButtonElement>('[data-action="cover"]');
      if (cover === null) throw new Error('Missing cover button');
      fireEvent.click(cover);
      expect(stage?.getAttribute('data-covered')).toBe('true');

      const peek = container.querySelector<HTMLButtonElement>('[data-action="peek"]');
      if (peek === null) throw new Error('Missing peek button');
      fireEvent.click(peek);
      expect(stage?.getAttribute('data-covered')).toBe('false');
    }

    expect(fake.calls.filter((call) => call.call === 'hint' || call.call === 'wrong')).toEqual([]);
  });

  it('does not offer a cover toggle that leaves the dots visible after a hint', () => {
    const level = generateLevel(12, 3, 'band-3-5');
    const fake = createFakeKit();
    const { container } = render(<QuickLookActivity level={level} band={asLookBand('band-3-5')} kit={fake.kit} />);
    const cover = container.querySelector<HTMLButtonElement>('[data-action="cover"]');
    if (cover === null) throw new Error('Missing cover button');
    fireEvent.click(cover);

    const wrong = [...container.querySelectorAll<HTMLButtonElement>('[data-tried]')].filter(
      (button) => button.textContent !== String(level.answer),
    );
    const [firstWrong, secondWrong] = wrong;
    if (!firstWrong || !secondWrong) throw new Error('Expected at least two wrong choices on level 3');
    fireEvent.click(firstWrong);
    fireEvent.click(secondWrong);

    // After the hint reveals the dots, no cover/peek button lets the child falsely cover them.
    expect(container.querySelector('[data-action="cover"]')).toBeNull();
    expect(container.querySelector('[data-action="peek"]')).toBeNull();
    expect(container.querySelector('.ql-stage')?.getAttribute('data-covered')).toBe('false');
  });

  it('switches the replayable instruction away from the leaf when a hint removes it before covering', () => {
    const level = generateLevel(12, 3, 'band-3-5');
    const fake = createFakeKit();
    const { container } = render(<QuickLookActivity level={level} band={asLookBand('band-3-5')} kit={fake.kit} />);
    const wrong = [...container.querySelectorAll<HTMLButtonElement>('[data-tried]')].filter(
      (button) => button.textContent !== String(level.answer),
    );
    const [firstWrong, secondWrong] = wrong;
    if (!firstWrong || !secondWrong) throw new Error('Expected at least two wrong choices on level 3');

    fireEvent.click(firstWrong);
    fireEvent.click(secondWrong);

    expect(container.querySelector('[data-action="cover"]')).toBeNull();
    expect(container.querySelector('[data-action="peek"]')).toBeNull();
    const instructions = fake.calls.filter((call) => call.call === 'instruction');
    const last = instructions.at(-1);
    expect(last && 'ids' in last ? last.ids : undefined).toEqual([strings.howMany.id]);
    expect(last && 'speak' in last ? last.speak : undefined).toBe(false);
  });
});
