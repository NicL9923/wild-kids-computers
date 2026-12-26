// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { generateLevel } from './level.ts';
import QuickLookActivity from './QuickLookActivity.tsx';

afterEach(cleanup);

describe('QuickLookActivity', () => {
  it('lets the child cover and look again repeatedly with no hint or mistake counted', () => {
    const level = generateLevel(12, 3, 'band-3-5');
    const fake = createFakeKit();
    const { container } = render(<QuickLookActivity level={level} band='band-3-5' kit={fake.kit} />);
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
});
