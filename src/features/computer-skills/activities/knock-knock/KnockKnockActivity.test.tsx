// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { resetInputKind } from '../../shared/inputKind.ts';
import { pointerIsCoarse } from '../../shared/testing/inputKind.ts';
import KnockKnockActivity from './KnockKnockActivity.tsx';
import { generateLevel, KNOCKS_PER_HINT } from './level.ts';
import { strings } from './strings.ts';

beforeEach(() => {
  resetInputKind();
  pointerIsCoarse();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** A finger that wobbles a little, with no click from the browser. */
function tap(door: HTMLElement) {
  door.getBoundingClientRect = () => new DOMRect(0, 0, 100, 150);
  act(() => {
    fireEvent.pointerDown(door, { pointerId: 1, pointerType: 'touch', clientX: 20, clientY: 20 });
    fireEvent.pointerUp(door, { pointerId: 1, pointerType: 'touch', clientX: 55, clientY: 60 });
  });
}

function show() {
  const level = generateLevel(1, 1, 'band-3-5');
  const fake = createFakeKit();
  const view = render(<KnockKnockActivity level={level} band={asLookBand('band-3-5')} kit={fake.kit} />);
  const doors = () => [...view.container.querySelectorAll<HTMLButtonElement>('.knock-door')];
  const open = () => doors().filter((door) => door.dataset.open === 'true').length;
  return { level, fake, doors, open };
}

describe('knock knock with a finger', () => {
  it('opens every door with a double tap', () => {
    const { level, fake, doors, open } = show();
    for (const door of doors()) {
      tap(door);
      act(() => fake.scheduler.advance(150));
      tap(door);
    }
    expect(open()).toBe(level.doors.length);
  });

  it('says tap, in the instruction and after slow single taps', () => {
    const { level, fake, doors } = show();
    expect(fake.calls).toContainEqual({ call: 'instruction', ids: [strings.tapInstruction.id], speak: true });
    const [door] = doors();
    if (door === undefined) throw new Error('No door');
    for (let knock = 0; knock < KNOCKS_PER_HINT; knock += 1) {
      tap(door);
      act(() => fake.scheduler.advance(level.windowMs + 2));
    }
    expect(fake.calls).toContainEqual({ call: 'hint', say: strings.tapTwice.id });
  });
});
