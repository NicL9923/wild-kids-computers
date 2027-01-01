// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import FractionsActivity from './FractionsActivity.tsx';
import { generateLevel, type FractionLevel } from './level.ts';
import { fractionName } from './names.ts';
import { strings } from './strings.ts';

afterEach(cleanup);

const levels = Array.from({ length: 40 }, (_, seed) =>
  [4, 5, 8].map((difficulty) => generateLevel(seed, difficulty, 'band-9-12')),
).flat();
const withMode = (mode: FractionLevel['mode']) => levels.filter((level) => level.mode === mode);

function show(level: FractionLevel): void {
  render(<FractionsActivity level={level} band={asLookBand('band-9-12')} kit={createFakeKit().kit} />);
}

describe('FractionsActivity for assistive technology', () => {
  it('describes each picture to choose from by its parts, not by the fraction asked for', () => {
    const pickPicture = withMode('pick-picture');
    expect(pickPicture.length).toBeGreaterThan(0);
    for (const level of pickPicture) {
      show(level);
      const asked = t(fractionName(level.target));
      const choices = within(screen.getByRole('group', { name: t(strings.pictures) })).getAllByRole('button');
      for (const choice of choices) {
        const name = choice.getAttribute('aria-label') ?? '';
        expect(name).not.toBe(asked);
        expect(name).toMatch(/cut into \d+ .*, \d+ shaded$/);
      }
      cleanup();
    }
  });

  it('describes the picture to read by its parts, never by a fraction the choices offer', () => {
    const pickFraction = withMode('pick-fraction');
    expect(pickFraction.length).toBeGreaterThan(0);
    for (const level of pickFraction) {
      show(level);
      const offered = level.fractions.map((fraction) => t(fractionName(fraction)));
      const name = document.querySelector('[data-picture-description]')?.textContent ?? '';
      expect(name).toMatch(/cut into \d+ .*, \d+ shaded$/);
      for (const fraction of offered) expect(name).not.toContain(fraction);
      cleanup();
    }
  });

  it('tells equal parts from parts that are not the same size', () => {
    const picture = {
      id: 'p',
      shape: 'bar',
      parts: [0.5, 0.5],
      shaded: [0],
      fraction: { numerator: 1, denominator: 2 },
    } as const;
    const unequal = { ...picture, id: 'q', parts: [0.7, 0.3], fraction: null };
    const [base] = withMode('pick-picture');
    if (base === undefined) throw new Error('Some seed gives a pick-picture round');
    const level: FractionLevel = { ...base, pictures: [picture, unequal] };
    show(level);
    expect(screen.getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual(
      expect.arrayContaining([
        'A bar cut into 2 equal parts, 1 shaded',
        'A bar cut into 2 parts that are not the same size, 1 shaded',
      ]),
    );
  });

  it('names a wrong equal picture by its fraction, and an unequal one as not the same size', () => {
    const [base] = withMode('pick-picture');
    if (base === undefined) throw new Error('Some seed gives a pick-picture round');
    const right = {
      id: 'p-right',
      shape: 'bar',
      parts: [0.5, 0.5],
      shaded: [0],
      fraction: { numerator: 1, denominator: 2 },
    } as const;
    const wrongEqual = {
      id: 'p-third',
      shape: 'bar',
      parts: [1 / 3, 1 / 3, 1 / 3],
      shaded: [0],
      fraction: { numerator: 1, denominator: 3 },
    } as const;
    const wrongUnequal = {
      id: 'p-unequal',
      shape: 'bar',
      parts: [0.7, 0.3],
      shaded: [0],
      fraction: null,
    } as const;
    const level: FractionLevel = {
      ...base,
      target: right.fraction,
      pictures: [right, wrongEqual, wrongUnequal],
      answer: right.id,
    };
    const fakeEqual = createFakeKit();
    const viewEqual = render(<FractionsActivity level={level} band={asLookBand('band-6-8')} kit={fakeEqual.kit} />);
    const thirdBtn = viewEqual.container.querySelector<HTMLButtonElement>('[data-picture="p-third"]');
    if (thirdBtn === null) throw new Error('Missing p-third');
    fireEvent.click(thirdBtn);
    expect(fakeEqual.calls).toContainEqual({
      call: 'say',
      ids: [fractionName(wrongEqual.fraction).id, feedback.tryAnother.id],
    });
    cleanup();

    const fakeUnequal = createFakeKit();
    const viewUnequal = render(<FractionsActivity level={level} band={asLookBand('band-6-8')} kit={fakeUnequal.kit} />);
    const unequalBtn = viewUnequal.container.querySelector<HTMLButtonElement>('[data-picture="p-unequal"]');
    if (unequalBtn === null) throw new Error('Missing p-unequal');
    fireEvent.click(unequalBtn);
    expect(fakeUnequal.calls).toContainEqual({
      call: 'say',
      ids: [strings.notEqual.id, feedback.tryAnother.id],
    });
  });
});
