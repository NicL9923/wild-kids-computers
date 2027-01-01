// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { asContentBand, asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import FollowTheTrailActivity from './FollowTheTrailActivity.tsx';
import { ARRIVE_PAUSE_MS, FIELD, generateLevel, lengthOf, pointAt } from './level.ts';

afterEach(cleanup);

const LEVEL = generateLevel(4, 1, asContentBand('band-3-5'), asLookBand('band-3-5'));

function show() {
  const fake = createFakeKit();
  const view = render(<FollowTheTrailActivity level={LEVEL} band={asLookBand('band-3-5')} kit={fake.kit} />);
  const field = view.container.querySelector<HTMLElement>('.trail-field');
  if (field === null) throw new Error('No trail field');
  // Layout is the I/O edge: jsdom lays nothing out, so the field is one screen pixel per unit.
  Object.defineProperty(field, 'getBoundingClientRect', {
    value: () => new DOMRect(0, 0, FIELD.width, FIELD.height),
  });
  return { fake, field };
}

describe('follow the trail when the pointer moves faster than the screen draws', () => {
  it('walks the bug all the way home on one quick sweep along the path, and arrives once', () => {
    const { fake, field } = show();
    const length = lengthOf(LEVEL);
    // Small steps along the middle of the path, every one of them before React draws once.
    const step = LEVEL.width / 4;
    act(() => {
      for (let distance = 0; distance <= length + step; distance += step) {
        const at = pointAt(LEVEL, Math.min(distance, length));
        fireEvent.pointerMove(field, { clientX: at.x, clientY: at.y });
      }
    });
    expect(field.dataset.arrived).toBe('true');
    expect(fake.calls.filter((call) => call.call === 'hint')).toEqual([]);
    expect(fake.calls.filter((call) => call.call === 'correct')).toHaveLength(1);
    act(() => fake.scheduler.advance(ARRIVE_PAUSE_MS));
    expect(fake.calls.filter((call) => call.call === 'round-complete')).toEqual([
      { call: 'round-complete', outcome: { mistakes: 0 } },
    ]);
  });
});

describe('follow the trail with a finger', () => {
  it('keeps walking with the first finger when a second one lands elsewhere', () => {
    const { fake, field } = show();
    const finger = (pointerId: number, at: { x: number; y: number }) =>
      fireEvent.pointerMove(field, {
        pointerId,
        pointerType: 'touch',
        isPrimary: pointerId === 1,
        clientX: at.x,
        clientY: at.y,
      });
    const length = lengthOf(LEVEL);
    const step = LEVEL.width / 4;
    act(() => {
      for (let distance = 0; distance <= length + step; distance += step) {
        finger(1, pointAt(LEVEL, Math.min(distance, length)));
        // A resting palm or a friend's finger, off the path.
        finger(2, { x: 0, y: 0 });
      }
    });
    expect(field.dataset.arrived).toBe('true');
    expect(fake.calls.filter((call) => call.call === 'round-complete' || call.call === 'hint')).toEqual([]);
  });
});

describe('follow the trail when the finger lifts to rest', () => {
  it('lets the bug wait, and counts no mistake against the child', () => {
    const { fake, field } = show();
    const length = lengthOf(LEVEL);
    const step = LEVEL.width / 4;
    act(() => {
      let taken = 0;
      for (let distance = 0; distance <= length + step; distance += step) {
        const at = pointAt(LEVEL, Math.min(distance, length));
        const event = { pointerId: 1, pointerType: 'touch', clientX: at.x, clientY: at.y };
        fireEvent.pointerMove(field, event);
        taken += 1;
        if (taken % 6 === 0) {
          fireEvent.pointerUp(field, event);
          fireEvent.pointerLeave(field, event);
          fireEvent.pointerDown(field, event);
        }
      }
    });
    expect(field.dataset.arrived).toBe('true');
    act(() => fake.scheduler.advance(ARRIVE_PAUSE_MS));
    expect(fake.calls.filter((call) => call.call === 'round-complete' || call.call === 'hint')).toEqual([
      { call: 'round-complete', outcome: { mistakes: 0 } },
    ]);
  });
});
