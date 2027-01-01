// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { resetInputKind } from '../../shared/inputKind.ts';
import { pointerIsCoarse } from '../../shared/testing/inputKind.ts';
import { generateLevel } from './level.ts';
import PackThePicnicActivity from './PackThePicnicActivity.tsx';
import { strings } from './strings.ts';

beforeEach(resetInputKind);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  resetInputKind();
});

function setup(difficulty: number) {
  const level = generateLevel(1, difficulty, asContentBand('band-3-5'), asLookBand('band-3-5'));
  const fake = createFakeKit();
  const view = render(<PackThePicnicActivity level={level} band={asLookBand('band-3-5')} kit={fake.kit} />);
  const piece = view.container.querySelector<HTMLButtonElement>('[data-piece]');
  const basket = view.container.querySelector<HTMLElement>('[data-place]');
  if (piece === null || basket === null) throw new Error('Missing piece or place');
  piece.getBoundingClientRect = () => new DOMRect(10, 10, 80, 80);
  basket.getBoundingClientRect = () => new DOMRect(400, 10, 120, 120);
  return { level, fake, piece };
}

function dragAndDropEarly(piece: HTMLButtonElement, pointerType: 'mouse' | 'touch') {
  fireEvent.pointerDown(piece, { pointerId: 1, pointerType, button: 0, clientX: 40, clientY: 40 });
  fireEvent.pointerMove(window, { pointerId: 1, pointerType, buttons: 1, clientX: 200, clientY: 200 });
  fireEvent.pointerUp(window, { pointerId: 1, pointerType, button: 0, clientX: 200, clientY: 200 });
}

describe('early drop hint', () => {
  it('hints click-then-click once after two early mouse drags to the basket', () => {
    const { fake, piece } = setup(1);
    dragAndDropEarly(piece, 'mouse');
    expect(fake.calls.filter((call) => call.call === 'hint')).toEqual([]);
    dragAndDropEarly(piece, 'mouse');
    dragAndDropEarly(piece, 'mouse');
    expect(fake.calls.filter((call) => call.call === 'hint')).toEqual([
      { call: 'hint', say: strings.earlyDropBasket.id },
    ]);
  });

  it('hints tap-then-tap on touch', () => {
    pointerIsCoarse();
    const { fake, piece } = setup(1);
    dragAndDropEarly(piece, 'touch');
    dragAndDropEarly(piece, 'touch');
    expect(fake.calls.filter((call) => call.call === 'hint')).toEqual([
      { call: 'hint', say: strings.earlyDropBasketTouch.id },
    ]);
  });
});
