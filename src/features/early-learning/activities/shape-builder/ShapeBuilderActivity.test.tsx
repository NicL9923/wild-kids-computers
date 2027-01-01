// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { shapes as shapeNames } from '../../../../core/strings/shared/index.ts';
import { generateLevel } from './level.ts';
import ShapeBuilderActivity from './ShapeBuilderActivity.tsx';

afterEach(cleanup);

describe('ShapeBuilderActivity target accessibility', () => {
  it('labels missing shape outlines and announces them when keyboard arrows move a carried tile', () => {
    const level = generateLevel(1, 1, 'band-3-5');
    const fake = createFakeKit();
    const { container } = render(<ShapeBuilderActivity level={level} band={asLookBand('band-3-5')} kit={fake.kit} />);
    const expectedShapes = level.missing.map((pieceIndex) => {
      const piece = level.picture.pieces[pieceIndex];
      if (piece === undefined) throw new Error(`Missing piece ${String(pieceIndex)}`);
      return piece.shape;
    });
    const outlines = [...container.querySelectorAll<HTMLElement>('.sb-outline')];
    expect(outlines.map((el) => el.getAttribute('aria-label'))).toEqual(
      expectedShapes.map((shape) => t(shapeNames[shape])),
    );

    const tile = container.querySelector<HTMLElement>('.sb-tile');
    if (tile === null) throw new Error('Expected a shape tile');
    act(() => {
      fireEvent.keyDown(tile, { key: 'Enter' });
      fireEvent.keyDown(tile, { key: 'ArrowRight' });
    });
    const spoken = fake.calls.flatMap((call) => (call.call === 'label' ? [call.ids] : []));
    expect(spoken).toEqual(expectedShapes.slice(0, 2).map((shape) => [shapeNames[shape].id]));
  });
});
