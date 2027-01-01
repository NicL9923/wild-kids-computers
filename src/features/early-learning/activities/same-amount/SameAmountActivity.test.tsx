// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import { generateLevel } from './level.ts';
import { spokenFraction } from './names.ts';
import SameAmountActivity from './SameAmountActivity.tsx';

afterEach(cleanup);

describe('SameAmountActivity', () => {
  it('says the fraction shown by a wrong picture', () => {
    const level = generateLevel(1, 1, 'band-9-12');
    const wrong = level.pictures.find((picture) => picture.id !== level.answer);
    if (wrong?.fraction == null) throw new Error('No wrong picture with fraction');
    const fake = createFakeKit();
    const { container } = render(<SameAmountActivity level={level} band={asLookBand('band-9-12')} kit={fake.kit} />);
    const btn = container.querySelector<HTMLButtonElement>(`[data-picture="${wrong.id}"]`);
    if (btn === null) throw new Error('Missing wrong picture button');
    fireEvent.click(btn);
    expect(fake.calls).toContainEqual({
      call: 'say',
      ids: [...spokenFraction(wrong.fraction).map((handle) => handle.id), feedback.tryAnother.id],
    });
  });
});
