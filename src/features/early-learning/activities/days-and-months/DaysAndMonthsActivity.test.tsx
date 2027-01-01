// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import DaysAndMonthsActivity from './DaysAndMonthsActivity.tsx';
import { nameOf } from './names.ts';

afterEach(cleanup);

describe('DaysAndMonthsActivity anchored wrap-around order', () => {
  it('shows slot 0 as a fixed anchor and excludes it from movable tiles', () => {
    const fake = createFakeKit();
    render(
      <DaysAndMonthsActivity
        level={{ mode: 'order', cycle: 'days', run: [5, 6, 0, 1], anchored: true, tiles: [1, 0, 6] }}
        band={asLookBand('band-6-8')}
        kit={fake.kit}
      />,
    );
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(4);
    expect(items[0]?.getAttribute('data-shown')).toBe('5');
    expect(items[0]?.textContent).toBe(t(nameOf('days', 5)));
    expect(items[1]?.getAttribute('data-box')).toBe('1');
    const tiles = screen.getAllByRole('button').map((button) => button.textContent);
    expect(tiles).toEqual([t(nameOf('days', 1)), t(nameOf('days', 0)), t(nameOf('days', 6))]);
  });
});
