// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import CountTheFlowersActivity from './CountTheFlowersActivity.tsx';
import { generateLevel } from './level.ts';
import { numberHandle } from '../../../../core/strings/shared/index.ts';

afterEach(cleanup);

describe('CountTheFlowersActivity', () => {
  it('hints the right number after two wrong tries', () => {
    const fake = createFakeKit();
    const level = generateLevel(1, 2, 'band-3-5');
    render(<CountTheFlowersActivity level={level} band='band-3-5' kit={fake.kit} />);
    const wrong = level.choices.filter((choice) => choice !== level.count).slice(0, 2);
    expect(wrong).toHaveLength(2);
    for (const choice of wrong) {
      fireEvent.click(screen.getByRole('button', { name: String(choice) }));
    }
    expect(fake.calls).toContainEqual({ call: 'hint', say: null });
    const last = wrong.at(-1) ?? 0;
    expect(fake.calls.at(-1)).toEqual({
      call: 'say',
      ids: [numberHandle(last).id, feedback.tryAnother.id, feedback.hereItIs.id],
    });
    expect(screen.getByRole('button', { name: String(level.count) }).getAttribute('data-hint')).toBe('true');
  });
});
