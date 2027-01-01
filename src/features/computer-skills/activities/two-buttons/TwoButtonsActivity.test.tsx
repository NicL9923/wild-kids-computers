// @vitest-environment jsdom
import { act, cleanup, createEvent, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { resetInputKind } from '../../shared/inputKind.ts';
import { pointerIsCoarse } from '../../shared/testing/inputKind.ts';
import { generateLevel, type MouseButton } from './level.ts';
import { strings } from './strings.ts';
import { HOLD_MS } from './press.ts';
import TwoButtonsActivity from './TwoButtonsActivity.tsx';

beforeEach(resetInputKind);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function show() {
  const level = generateLevel(1, 4, 'band-6-8');
  const fake = createFakeKit();
  const view = render(<TwoButtonsActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);
  const card = (): HTMLButtonElement => {
    const found = view.container.querySelector<HTMLButtonElement>('.buttons-card');
    if (found === null) throw new Error('No card');
    return found;
  };
  const sorted = () => Number(view.container.querySelector('.buttons-board')?.getAttribute('data-sorted'));
  const wanted = (): MouseButton => (card().dataset.button === 'right' ? 'right' : 'left');
  const wrongs = () => fake.calls.filter((call) => call.call === 'wrong');
  let time = 1000;
  /** A pointer event at a time, so two taps can be close together or far apart. */
  const pointer = (type: 'pointerDown' | 'pointerUp', target: Element, after = 1000) => {
    time += after;
    const event = createEvent[type](target, { pointerId: 1, pointerType: 'touch', button: 0 });
    Object.defineProperty(event, 'timeStamp', { value: time });
    fireEvent(target, event);
  };
  const tap = (after?: number) => {
    const target = card();
    pointer('pointerDown', target, after);
    pointer('pointerUp', target, 50);
  };
  const hold = () => {
    const target = card();
    pointer('pointerDown', target);
    act(() => fake.scheduler.advance(HOLD_MS));
    pointer('pointerUp', target, HOLD_MS);
  };
  return { level, fake, view, card, sorted, wanted, wrongs, tap, hold, pointer };
}

describe('two buttons with a finger', () => {
  beforeEach(pointerIsCoarse);

  it('finishes a round: a tap for the left box, a touch and hold for the right', () => {
    const shown = show();
    for (let index = 0; index < shown.level.things.length; index += 1) {
      if (shown.wanted() === 'left') shown.tap();
      else shown.hold();
      expect(shown.sorted()).toBe(index + 1);
    }
    expect(shown.wrongs()).toEqual([]);
  });

  it('says how to tap and hold, and never to click', () => {
    const shown = show();
    expect(shown.fake.calls).toContainEqual({
      call: 'instruction',
      ids: [strings.tapInstruction.id, strings.holdTip.id],
      shown: [strings.tapInstruction.id],
      speak: true,
    });
    expect(shown.view.container.textContent).not.toMatch(/click the/i);
  });

  it('names the other gesture after the wrong one', () => {
    const shown = show();
    const want = shown.wanted();
    if (want === 'left') shown.hold();
    else shown.tap();
    expect(shown.wrongs()).toEqual([
      { call: 'wrong', say: want === 'left' ? strings.tapOnce.id : strings.holdDown.id },
    ]);
  });

  it('takes the second tap of a double tap as the same answer, not the next one', () => {
    const shown = show();
    while (shown.wanted() !== 'left') shown.hold();
    const before = shown.sorted();
    shown.tap();
    shown.tap(100);
    expect(shown.sorted()).toBe(before + 1);
    expect(shown.wrongs()).toEqual([]);
  });

  it('ignores the click and the menu a browser adds after a touch', () => {
    const shown = show();
    while (shown.wanted() !== 'right') shown.tap();
    const before = shown.sorted();
    const target = shown.card();
    shown.pointer('pointerDown', target);
    act(() => shown.fake.scheduler.advance(HOLD_MS));
    fireEvent.contextMenu(shown.card());
    shown.pointer('pointerUp', shown.card(), HOLD_MS);
    fireEvent.click(shown.card(), { detail: 1 });
    expect(shown.sorted()).toBe(before + 1);
    expect(shown.wrongs()).toEqual([]);
  });

  it('does nothing when the finger slides off before letting go', () => {
    const shown = show();
    const target = shown.card();
    target.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100);
    shown.pointer('pointerDown', target);
    fireEvent(
      target,
      createEvent.pointerUp(target, { pointerId: 1, pointerType: 'touch', clientX: 500, clientY: 500 }),
    );
    act(() => shown.fake.scheduler.advance(HOLD_MS * 2));
    expect(shown.sorted()).toBe(0);
    expect(shown.wrongs()).toEqual([]);
  });
});

function rightClick(card: HTMLElement) {
  fireEvent.pointerDown(card, { pointerId: 1, pointerType: 'mouse', button: 2 });
}

describe('two buttons with a mouse', () => {
  it('prints the trackpad tip under the card only, and says it on replay', () => {
    const fake = createFakeKit();
    const setInstruction = vi.spyOn(fake.kit, 'setInstruction');
    const level = generateLevel(1, 4, 'band-6-8');
    const view = render(<TwoButtonsActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);
    expect(setInstruction).toHaveBeenCalledWith([strings.instruction, strings.trackpad], {
      speak: false,
      shown: [strings.instruction],
    });
    expect(view.container.querySelector('.buttons-tip')?.textContent).toBe(strings.trackpad.text);
  });

  it('counts one right click once, whether or not a menu event follows', () => {
    const shown = show();
    while (shown.wanted() !== 'right') fireEvent.click(shown.card(), { detail: 1 });
    const before = shown.sorted();
    rightClick(shown.card());
    fireEvent.contextMenu(shown.card());
    expect(shown.sorted()).toBe(before + 1);
    expect(shown.wrongs()).toEqual([]);
  });

  it('opens a right click from the menu key, which has no pointer', () => {
    const shown = show();
    while (shown.wanted() !== 'right') fireEvent.click(shown.card(), { detail: 0 });
    const before = shown.sorted();
    fireEvent.contextMenu(shown.card());
    expect(shown.sorted()).toBe(before + 1);
  });

  it('presses once for a held Enter, not once for every key repeat', () => {
    const shown = show();
    expect(fireEvent.keyDown(shown.card(), { key: 'Enter' })).toBe(true);
    expect(fireEvent.keyDown(shown.card(), { key: 'Enter', repeat: true })).toBe(false);
  });

  it('takes the second click of a double-click as the same answer', () => {
    const shown = show();
    while (shown.wanted() !== 'left') rightClick(shown.card());
    const before = shown.sorted();
    fireEvent.click(shown.card(), { detail: 1 });
    fireEvent.click(shown.card(), { detail: 2 });
    expect(shown.sorted()).toBe(before + 1);
    expect(shown.wrongs()).toEqual([]);
  });
});
