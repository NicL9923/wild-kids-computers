// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { feedback, numberHandle } from '../../../../core/strings/shared/index.ts';
import DecimalsOnTheLineActivity from './DecimalsOnTheLineActivity.tsx';
import { decimalDigits, generateLevel } from './level.ts';
import { strings } from './strings.ts';

afterEach(cleanup);

describe('DecimalsOnTheLineActivity', () => {
  it('says the decimal value at a wrong mark in a place round', () => {
    const level = generateLevel(5, 2, 'band-9-12');
    const wrong = level.marks.find((mark) => !mark.labeled && mark.index !== level.target);
    if (wrong === undefined) throw new Error('No wrong mark');
    const { whole, digits } = decimalDigits(wrong.value, level.places);
    const fake = createFakeKit();
    const { container } = render(
      <DecimalsOnTheLineActivity level={level} band={asLookBand('band-9-12')} kit={fake.kit} />,
    );
    const btn = container.querySelector<HTMLButtonElement>(`.line-spot[data-mark="${String(wrong.index)}"]`);
    if (btn === null) throw new Error('Missing wrong mark button');
    fireEvent.click(btn);
    expect(fake.calls).toContainEqual({
      call: 'say',
      ids: [
        numberHandle(whole).id,
        strings.point.id,
        ...digits.map((digit) => numberHandle(digit).id),
        feedback.tryAnother.id,
      ],
    });
  });
});
