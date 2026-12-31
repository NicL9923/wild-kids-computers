// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import FractionsOnTheLineActivity from './FractionsOnTheLineActivity.tsx';
import { generateLevel } from './level.ts';

afterEach(cleanup);

function accessibleText(root: Element): string {
  const parts: string[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const value = node.textContent?.trim();
      if (value) parts.push(value);
      return;
    }
    if (!(node instanceof Element)) return;
    if (node.getAttribute('aria-hidden') === 'true') return;
    const label = node.getAttribute('aria-label');
    if (label) parts.push(label);
    for (const child of node.childNodes) walk(child);
  };
  walk(root);
  return parts.join(' | ');
}

describe('FractionsOnTheLineActivity', () => {
  it('starts level 1 seed 0 with at least two selectable marks and no hint', () => {
    const level = generateLevel(0, 1, 'band-6-8');
    const fake = createFakeKit();
    const { container } = render(
      <FractionsOnTheLineActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />,
    );
    const choices = [...container.querySelectorAll<HTMLButtonElement>('[data-tried]')];
    expect(choices.length).toBeGreaterThanOrEqual(2);
    expect(container.querySelectorAll('[data-hint="true"]')).toHaveLength(0);
    // Placement button labels describe mark positions without giving away the answer fraction name.
    const labels = choices.map((button) => button.getAttribute('aria-label') ?? '');
    expect(labels.every((label) => label.length > 0)).toBe(true);
    expect(labels.join(' ')).not.toMatch(/one half|one fourth|three fourths/i);
  });

  it('gives screen readers distinct interval and mark descriptions without revealing the answer', () => {
    const readPairs = [
      [3, 6, 10],
      [6, 7, 8],
    ] as const;
    for (const [difficulty, seedA, seedB] of readPairs) {
      const levelA = generateLevel(seedA, difficulty, 'band-9-12');
      const levelB = generateLevel(seedB, difficulty, 'band-9-12');
      const fakeA = createFakeKit();
      const viewA = render(
        <FractionsOnTheLineActivity level={levelA} band={asLookBand('band-9-12')} kit={fakeA.kit} />,
      );
      const textA = accessibleText(viewA.container);
      viewA.unmount();

      const fakeB = createFakeKit();
      const viewB = render(
        <FractionsOnTheLineActivity level={levelB} band={asLookBand('band-9-12')} kit={fakeB.kit} />,
      );
      const textB = accessibleText(viewB.container);
      viewB.unmount();

      expect(textA, `level ${difficulty} seeds ${seedA} vs ${seedB}`).not.toBe(textB);
      expect(textA).toMatch(/equal parts/);
      expect(textA).toMatch(/mark(s)? (after|before)/);
      expect(textB).toMatch(/equal parts/);
      expect(textB).toMatch(/mark(s)? (after|before)/);
    }
  });
});
