// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { feedback, numberHandle } from '../../../../core/strings/shared/index.ts';
import { generateLevel } from './level.ts';
import MatchNumeralToQuantityActivity from './MatchNumeralToQuantityActivity.tsx';
import { strings } from './strings.ts';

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

  it('marks an empty zero card accessibly and explains zero when tries run out', () => {
    let zeroLevel = generateLevel(0, 3, 'band-6-8');
    for (let seed = 0; seed < 200; seed += 1) {
      const candidate = generateLevel(seed, 3, 'band-6-8');
      if (candidate.target === 0) {
        zeroLevel = candidate;
        break;
      }
    }
    expect(zeroLevel.target).toBe(0);
    const fake = createFakeKit();
    const { container } = render(
      <MatchNumeralToQuantityActivity level={zeroLevel} band={asLookBand('band-6-8')} kit={fake.kit} />,
    );
    const emptyButton = container.querySelector<HTMLButtonElement>(`[data-group="${zeroLevel.answer}"]`);
    expect(emptyButton?.getAttribute('data-empty')).toBe('true');
    expect(emptyButton?.getAttribute('aria-label')).toBe('Empty group');
    const wrongs = zeroLevel.groups.filter((group) => group.id !== zeroLevel.answer);
    for (const wrong of wrongs) {
      const btn = container.querySelector<HTMLButtonElement>(`[data-group="${wrong.id}"]`);
      if (btn !== null) fireEvent.click(btn);
    }
    expect(fake.calls).toContainEqual({
      call: 'say',
      ids: [feedback.hereItIs.id, strings.zeroMeansNone.id],
    });
  });
});
