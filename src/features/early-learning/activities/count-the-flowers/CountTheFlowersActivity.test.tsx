// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { feedback, numberHandle } from '../../../../core/strings/shared/index.ts';
import CountTheFlowersActivity from './CountTheFlowersActivity.tsx';
import { generateLevel } from './level.ts';

afterEach(cleanup);

describe('CountTheFlowersActivity', () => {
  it('hints the right number after two wrong tries, and counts the flowers to show why', () => {
    const fake = createFakeKit();
    const level = generateLevel(1, 2, 'band-3-5');
    render(<CountTheFlowersActivity level={level} band='band-3-5' kit={fake.kit} />);
    const wrong = level.choices.filter((choice) => choice !== level.count).slice(0, 2);
    expect(wrong).toHaveLength(2);
    for (const choice of wrong) {
      fireEvent.click(screen.getByRole('button', { name: String(choice) }));
    }
    expect(fake.calls).toContainEqual({ call: 'hint', say: null });
    expect(fake.calls).toContainEqual({
      call: 'say',
      ids: [feedback.hereItIs.id, ...Array.from({ length: level.count }, (_, index) => numberHandle(index + 1).id)],
    });
    // The fake speaks every turn at once, so the count has reached the last flower.
    expect(document.querySelectorAll('.flowers-flower[data-lit="true"]')).toHaveLength(level.count);
    expect(screen.getByRole('button', { name: String(level.count) }).getAttribute('data-hint')).toBe('true');
  });
});
