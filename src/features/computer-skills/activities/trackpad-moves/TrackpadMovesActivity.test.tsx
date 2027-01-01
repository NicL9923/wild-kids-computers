// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { emojiNames } from '../../../../core/strings/shared/index.ts';
import { resetInputKind } from '../../shared/inputKind.ts';
import { pointerIsCoarse } from '../../shared/testing/inputKind.ts';
import { generateLevel, type Direction } from './level.ts';
import { strings } from './strings.ts';
import TrackpadMovesActivity from './TrackpadMovesActivity.tsx';

afterEach(cleanup);

const LEVEL = generateLevel(8, 1, 'band-6-8');

/** Layout is the I/O edge here: jsdom lays nothing out, so each element gets a fixed box. */
function placeAt(element: Element | null, left: number, top: number, width: number, height: number): void {
  if (element === null) throw new Error('Nothing to place');
  Object.defineProperty(element, 'getBoundingClientRect', {
    configurable: true,
    value: () => new DOMRect(left, top, width, height),
  });
}

describe('trackpad moves when scrolls come faster than the screen draws', () => {
  it('sparkles and says to tap once when the find scrolls into view', () => {
    const fake = createFakeKit();
    const view = render(<TrackpadMovesActivity level={LEVEL} band={asLookBand('band-6-8')} kit={fake.kit} />);
    const scene = view.container.querySelector('.trackpad-window');
    placeAt(scene, 0, 0, 1000, 600);
    // The find is now well inside the window, as after a scroll.
    placeAt(view.container.querySelector(`[data-thing="${LEVEL.finds[0]?.id ?? ''}"]`), 400, 200, 130, 130);
    act(() => {
      if (scene === null) return;
      fireEvent.scroll(scene);
      fireEvent.scroll(scene);
    });
    expect(fake.calls.filter((call) => call.call === 'play')).toEqual([{ call: 'play', name: 'sparkle' }]);
    expect(fake.calls.filter((call) => call.call === 'instruction' && call.ids[0] === strings.tapIt.id)).toHaveLength(
      1,
    );
    // Advancing timers does not overwrite "Tap it." with the scroll instruction.
    act(() => fake.scheduler.advance(10));
    const instructions = fake.calls.filter((call) => call.call === 'instruction');
    expect(instructions.at(-1)?.ids).toEqual([strings.tapIt.id]);
  });
});

describe('trackpad moves live scroll direction guidance', () => {
  it('flips direction upward when the child overshoots past a target', () => {
    const fake = createFakeKit();
    const view = render(<TrackpadMovesActivity level={LEVEL} band={asLookBand('band-6-8')} kit={fake.kit} />);
    const scene = view.container.querySelector('.trackpad-window');
    const target = view.container.querySelector(`[data-thing="${LEVEL.finds[0]?.id ?? ''}"]`);
    if (scene === null || target === null) throw new Error('Missing scene or target');

    // Before layout (zero-size rects), guidance falls back to the level's static direction.
    expect(view.container.querySelector('.trackpad-edge-arrow')?.getAttribute('data-direction')).toBe(
      LEVEL.finds[0]?.direction,
    );

    // Target is below the viewport -> guide down.
    placeAt(scene, 0, 0, 1000, 600);
    placeAt(target, 400, 900, 130, 130);
    fireEvent.scroll(scene);
    expect(view.container.querySelector('.trackpad-edge-arrow')?.getAttribute('data-direction')).toBe('down');
    expect(view.container.querySelector('.trackpad-gesture')?.getAttribute('data-gesture')).toBe('down');

    // Overshot: target is now above the viewport -> guide back up.
    placeAt(target, 400, -500, 130, 130);
    fireEvent.scroll(scene);
    expect(view.container.querySelector('.trackpad-edge-arrow')?.getAttribute('data-direction')).toBe('up');
    expect(view.container.querySelector('.trackpad-gesture')?.getAttribute('data-gesture')).toBe('up');
  });

  it('guides back along the dominant axis when scrolling off-axis on a 3x3 grid', () => {
    const gridLevel = generateLevel(1, 5, 'band-6-8');
    const first = gridLevel.finds[0];
    if (first === undefined) throw new Error('Missing first find');
    const fake = createFakeKit();
    const view = render(<TrackpadMovesActivity level={gridLevel} band={asLookBand('band-6-8')} kit={fake.kit} />);
    const scene = view.container.querySelector('.trackpad-window');
    const target = view.container.querySelector(`[data-thing="${first.id}"]`);
    if (scene === null || target === null) throw new Error('Missing scene or target');

    placeAt(scene, 0, 0, 1000, 600);

    // Horizontal dominant: target is far right and slightly below viewport center (500, 300).
    placeAt(target, 1200, 400, 130, 130);
    fireEvent.scroll(scene);
    expect(view.container.querySelector('.trackpad-edge-arrow')?.getAttribute('data-direction')).toBe('right');
    expect(view.container.querySelector('.trackpad-gesture')?.getAttribute('data-gesture')).toBe('right');

    // Vertical dominant: target is slightly left and far above viewport center.
    placeAt(target, 300, -600, 130, 130);
    fireEvent.scroll(scene);
    expect(view.container.querySelector('.trackpad-edge-arrow')?.getAttribute('data-direction')).toBe('up');
    expect(view.container.querySelector('.trackpad-gesture')?.getAttribute('data-gesture')).toBe('up');

    // Tie-break (|dx| === |dy|): horizontal wins -> left.
    // Viewport center (500, 300), target size 130 -> center offset (-700, 700).
    placeAt(target, -265, 935, 130, 130);
    fireEvent.scroll(scene);
    expect(view.container.querySelector('.trackpad-edge-arrow')?.getAttribute('data-direction')).toBe('left');
    expect(view.container.querySelector('.trackpad-gesture')?.getAttribute('data-gesture')).toBe('left');
  });

  it('updates the replay instruction silently when scrolling flips direction, and keeps tapIt once seen', () => {
    const level = generateLevel(1, 2, 'band-6-8');
    const first = level.finds[0];
    if (first === undefined) throw new Error('Expected first find');
    expect(first.direction).toBe('down');
    const fake = createFakeKit();
    const view = render(<TrackpadMovesActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);
    const scene = view.container.querySelector('.trackpad-window');
    const target = view.container.querySelector(`[data-thing="${first.id}"]`);
    if (scene === null || target === null) throw new Error('Expected scene and target');

    const instructions = () => fake.calls.filter((call) => call.call === 'instruction');

    placeAt(scene, 0, 0, 1000, 600);
    // Overshoot past the middle-row target so it now sits above the viewport.
    placeAt(target, 435, -350, 130, 130);
    fireEvent.scroll(scene);
    expect(view.container.querySelector('.trackpad-edge-arrow')?.getAttribute('data-direction')).toBe('up');
    const lastAfterFlip = instructions().at(-1);
    expect(lastAfterFlip?.ids[0]).toBe(strings.scrollUp.id);
    expect(lastAfterFlip?.speak).toBe(false);

    // Bring target into view -> switches to tapIt and keeps it on further scroll.
    placeAt(target, 435, 235, 130, 130);
    fireEvent.scroll(scene);
    expect(instructions().at(-1)?.ids).toEqual([strings.tapIt.id]);
    const countAfterSeen = instructions().length;
    placeAt(target, 435, 900, 130, 130);
    fireEvent.scroll(scene);
    expect(instructions()).toHaveLength(countAfterSeen);
  });
});

describe('trackpad moves on a touch screen', () => {
  beforeEach(() => {
    resetInputKind();
    pointerIsCoarse();
  });

  afterEach(() => vi.unstubAllGlobals());

  /** The finger moves against the way the scene is to go. */
  const SWIPE: Readonly<Record<Direction, string>> = {
    down: strings.swipeUp.id,
    up: strings.swipeDown.id,
    right: strings.swipeLeft.id,
    left: strings.swipeRight.id,
  };

  it('says which way to swipe from the first find, and draws one finger moving that way', () => {
    const find = LEVEL.finds[0];
    if (find === undefined) throw new Error('No find');
    const fake = createFakeKit();
    const view = render(<TrackpadMovesActivity level={LEVEL} band={asLookBand('band-6-8')} kit={fake.kit} />);
    expect(fake.calls).toContainEqual({
      call: 'instruction',
      ids: [SWIPE[find.direction], emojiNames[find.kind].id],
      speak: true,
    });
    expect(view.container.querySelectorAll('.trackpad-finger')).toHaveLength(1);
    expect(view.container.textContent).not.toMatch(/trackpad|two fingers|click/i);
  });
});
