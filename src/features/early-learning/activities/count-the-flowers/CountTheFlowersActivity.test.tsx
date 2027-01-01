// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { feedback, numberHandle } from '../../../../core/strings/shared/index.ts';
import CountTheFlowersActivity from './CountTheFlowersActivity.tsx';
import { groupFlowersByFive } from './flowerGroups.ts';
import { generateLevel, type FlowersLevel } from './level.ts';

afterEach(cleanup);

describe('CountTheFlowersActivity', () => {
  it('hints the right number after two wrong tries, and counts the flowers to show why', () => {
    const fake = createFakeKit();
    const level = generateLevel(1, 2, 'band-3-5');
    render(<CountTheFlowersActivity level={level} band={asLookBand('band-3-5')} kit={fake.kit} />);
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

  it('rings each group of five when explaining counts past ten', () => {
    let level: FlowersLevel | undefined;
    for (let seed = 1; seed < 200; seed += 1) {
      const candidate = generateLevel(seed, 9, 'band-6-8');
      if (candidate.count === 17 && candidate.arrangement === 'scatter') {
        level = candidate;
        break;
      }
    }
    if (level === undefined) throw new Error('Expected a 17-flower scattered round');
    const grouping = groupFlowersByFive(level.flowers, level.size, level.arrangement);
    expect(grouping.groups).toHaveLength(3);
    expect(grouping.groups.map((group) => group.total)).toEqual([5, 10, 15]);
    const groupedIds = grouping.groups.flatMap((group) => group.flowers.map((flower) => flower.id));
    expect(new Set(groupedIds).size).toBe(15);
    const maxX = (index: number) => Math.max(...(grouping.groups[index]?.flowers.map((flower) => flower.x) ?? []));
    const minX = (index: number) => Math.min(...(grouping.groups[index]?.flowers.map((flower) => flower.x) ?? []));
    expect(maxX(0)).toBeLessThanOrEqual(minX(1));
    expect(maxX(1)).toBeLessThanOrEqual(minX(2));

    const fake = createFakeKit();
    const { container } = render(
      <CountTheFlowersActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />,
    );
    expect(container.querySelectorAll('.flowers-group-ring')).toHaveLength(0);
    const wrong = level.choices.filter((choice) => choice !== level.count).slice(0, 2);
    for (const choice of wrong) {
      fireEvent.click(screen.getByRole('button', { name: String(choice) }));
    }
    expect(fake.calls).toContainEqual({
      call: 'say',
      ids: [
        feedback.hereItIs.id,
        numberHandle(5).id,
        numberHandle(10).id,
        numberHandle(15).id,
        numberHandle(16).id,
        numberHandle(17).id,
      ],
    });
    expect(container.querySelectorAll('.flowers-group-ring')).toHaveLength(3);
    expect([...container.querySelectorAll('.flowers-group-badge text')].map((node) => node.textContent)).toEqual([
      '5',
      '10',
      '15',
    ]);
    expect(container.querySelectorAll('.flowers-flower[data-lit="true"]')).toHaveLength(17);
  });
});
