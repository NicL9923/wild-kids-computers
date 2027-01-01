// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import ColorMatchActivity from './ColorMatchActivity.tsx';
import { generateLevel } from './level.ts';
import type { ColorMatchState } from './state.ts';
import { strings } from './strings.ts';

afterEach(cleanup);

describe('ColorMatchActivity pattern switch', () => {
  it('speaks the pattern toggle label on focus and click', () => {
    let value: ColorMatchState = { patterns: false };
    const fake = createFakeKit<ColorMatchState>({
      state: {
        loaded: true,
        get value() {
          return value;
        },
        update(change) {
          value = change(value);
        },
      },
    });
    render(<ColorMatchActivity level={generateLevel(1, 1, 'band-3-5')} band={asLookBand('band-3-5')} kit={fake.kit} />);
    const toggle = screen.getByRole('button', { name: t(strings.patterns) });
    fireEvent.focus(toggle);
    expect(fake.calls).toContainEqual({ call: 'label', ids: [strings.patterns.id] });
    fireEvent.click(toggle);
    expect(value.patterns).toBe(true);
    expect(fake.calls.filter((call) => call.call === 'say' && call.ids[0] === strings.patterns.id)).toHaveLength(1);
  });
});
