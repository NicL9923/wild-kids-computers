// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { pressBeforeRender } from '../../../../activityShell/testing/keys.ts';
import { strings as feedback } from '../../../../core/strings/shared/feedback.ts';
import BuildABodyActivity from './BuildABodyActivity.tsx';
import { generateLevel } from './level.ts';
import type { PlaceId } from './places.ts';
import { strings } from './strings.ts';

afterEach(cleanup);

/** The smallest round: the head and two legs are loose. */
const LEVEL = generateLevel(7, 1, 'band-3-5');

function play(level = LEVEL) {
  const fake = createFakeKit();
  const view = render(<BuildABodyActivity level={level} band={asLookBand('band-3-5')} kit={fake.kit} />);
  const find = (selector: string) => {
    const element = view.container.querySelector<HTMLElement>(selector);
    if (element === null) throw new Error(`Nothing matches ${selector}.`);
    return element;
  };
  const piece = (id: PlaceId) => find(`[data-piece="${id}"]`);
  const place = (id: PlaceId) => find(`[data-place="${id}"]`);
  // jsdom lays nothing out, so give each place a box of its own.
  view.container.querySelectorAll<HTMLElement>('[data-place]').forEach((element, index) => {
    element.getBoundingClientRect = () => new DOMRect(index * 100, 0, 80, 80);
  });
  /** Click to pick up, then click on the place. */
  const carry = (from: PlaceId, to: PlaceId) => {
    fireEvent.pointerDown(piece(from), { button: 0, pointerId: 1 });
    fireEvent.pointerUp(window, { button: 0, pointerId: 1 });
    const at = place(to).getBoundingClientRect();
    const point = { button: 0, pointerId: 1, clientX: at.x + 40, clientY: 40 };
    fireEvent.pointerDown(window, point);
    fireEvent.pointerUp(window, point);
  };
  const said = () => fake.calls.flatMap((each) => (each.call === 'say' ? [each.ids] : []));
  const of = (call: string) => fake.calls.filter((each) => each.call === call);
  const filled = (id: PlaceId) => find(`g[data-part="${id}"]`).dataset['filled'];
  return { fake, view, piece, place, carry, said, of, filled };
}

describe('Build a body', () => {
  it('names a part when it is picked up and when it is put where it goes', () => {
    const { carry, said, of, filled, view } = play();
    expect(filled('head')).toBe('false');
    expect(filled('torso')).toBe('true');
    carry('head', 'head');
    expect(said()).toEqual([[strings.head.id], [strings.head.id]]);
    expect(filled('head')).toBe('true');
    expect(view.container.querySelector('[data-piece="head"]')).toBeNull();
    expect(of('correct')).toHaveLength(1);
  });

  it('takes a leg in either leg place', () => {
    const { carry, filled, of } = play();
    carry('leg-left', 'leg-right');
    expect(filled('leg-right')).toBe('true');
    expect(filled('leg-left')).toBe('false');
    expect(of('wrong')).toHaveLength(0);
  });

  it('sends a part home from the wrong place, and shows its place after two misses', () => {
    const { carry, place, piece, said, of, filled } = play();
    carry('head', 'leg-left');
    expect(of('wrong')).toHaveLength(1);
    expect(said()).toContainEqual([strings.head.id, feedback.goesSomewhereElse.id]);
    expect(filled('leg-left')).toBe('false');
    expect(piece('head')).toBeDefined();
    expect(place('head').dataset['hint']).toBe('false');
    carry('head', 'leg-right');
    expect(place('head').dataset['hint']).toBe('true');
    expect(of('hint')).toHaveLength(1);
  });

  it('can be built with the keyboard alone, and ends calmly once', () => {
    const { fake, piece, of, said } = play();
    for (const { id } of LEVEL.pieces) {
      // Places are stepped through in document order; go on until the named one is chosen.
      act(() => piece(id).focus());
      pressBeforeRender(['Enter']);
      for (let step = 0; step < 8; step += 1) {
        if (document.querySelector(`[data-place="${id}"][data-carry-over="true"]`) !== null) break;
        pressBeforeRender(['ArrowRight']);
      }
      pressBeforeRender(['Enter']);
    }
    expect(of('wrong')).toHaveLength(0);
    expect(of('correct')).toHaveLength(LEVEL.pieces.length);
    expect(said().at(-1)).toEqual([strings.leg.id, strings.done.id]);
    expect(of('round-complete')).toHaveLength(0);
    act(() => fake.scheduler.advance(5_000));
    expect(of('round-complete')).toHaveLength(1);
  });
});
