// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { feedback, numberHandle } from '../../../../core/strings/shared/index.ts';
import { generateLevel } from './level.ts';
import MatchNumeralToQuantityActivity from './MatchNumeralToQuantityActivity.tsx';

afterEach(cleanup);

describe('MatchNumeralToQuantityActivity', () => {
  it('says the count of a wrong group', () => {
    const level = generateLevel(3, 3, 'band-6-8');
    const wrong = level.groups.find((group) => group.id !== level.answer);
    if (wrong === undefined) throw new Error('No wrong group');
    const fake = createFakeKit();
    const { container } = render(
      <MatchNumeralToQuantityActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />,
    );
    const btn = container.querySelector<HTMLButtonElement>(`[data-group="${wrong.id}"]`);
    if (btn === null) throw new Error('Missing wrong group button');
    fireEvent.click(btn);
    expect(fake.calls).toContainEqual({
      call: 'say',
      ids: [numberHandle(wrong.count).id, feedback.tryAnother.id],
    });
  });
});
